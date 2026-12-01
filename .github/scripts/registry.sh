# shellcheck shell=bash
# Registry and git calls that ride out GitHub's transient failures (5xx, rate limits,
# timeouts, dropped connections, a manifest ghcr.io rejects right after its layers
# upload). A failed call is tried again after 10 s, doubling to 2 minutes, 8 attempts in
# all (about 9 minutes). A reference the registry says does not exist is an answer, not
# a failure: it is returned at once. Every function is safe to run again.
# Source it from a step: . .github/scripts/registry.sh

retry_attempts=${RETRY_ATTEMPTS:-8}
retry_first_pause=${RETRY_FIRST_PAUSE:-10}

# Sleeps before the attempt after $1.
_retry_pause() {
  local pause=$((retry_first_pause * 2 ** ($1 - 1)))
  [ "$pause" -le 120 ] || pause=120
  echo "Trying again in ${pause}s (attempt $(($1 + 1)) of $retry_attempts)." >&2
  sleep "$pause"
}

# retry COMMAND...: runs COMMAND until it succeeds, at most $retry_attempts times.
retry() {
  local attempt=1
  until "$@"; do
    if [ "$attempt" -ge "$retry_attempts" ]; then
      echo "Failed $attempt times: $*" >&2
      return 1
    fi
    _retry_pause "$attempt"
    attempt=$((attempt + 1))
  done
}

# registry_inspect FORMAT REF: prints `docker buildx imagetools inspect --format FORMAT REF`.
# Returns 0; 2 when the registry says REF does not exist; 1 when it could not tell.
registry_inspect() {
  local attempt=1 error
  error=$(mktemp)
  until docker buildx imagetools inspect --format "$1" "$2" 2> "$error"; do
    if grep -qiE 'not found|manifest unknown' "$error"; then
      rm -f "$error"
      return 2
    fi
    cat "$error" >&2
    if [ "$attempt" -ge "$retry_attempts" ]; then
      rm -f "$error"
      echo "Could not read $2." >&2
      return 1
    fi
    _retry_pause "$attempt"
    attempt=$((attempt + 1))
  done
  rm -f "$error"
}

# registry_digest REF: prints REF's manifest digest; returns as registry_inspect.
registry_digest() {
  registry_inspect '{{.Manifest.Digest}}' "$1"
}

# registry_revision REF: prints the commit REF's image names (its
# org.opencontainers.image.revision label; empty if it has none); returns as registry_inspect.
registry_revision() {
  local image status=0
  image=$(registry_inspect '{{json .Image}}' "$1") || status=$?
  [ "$status" -eq 0 ] || return "$status"
  # One image, or one per platform.
  jq -r 'if has("config") then .config.Labels["org.opencontainers.image.revision"] // ""
         else [.[] | .config.Labels["org.opencontainers.image.revision"] // ""] | first end' <<< "$image"
}

# registry_push REF: pushes the local image REF.
registry_push() {
  retry docker push -q "$1"
}

# registry_copy SOURCE TARGET: points the tag TARGET (repository:tag) at SOURCE
# (repository@digest), a carbon copy of its manifest, and checks that it does.
registry_copy() {
  local want=${1##*@} got status=0
  retry docker buildx imagetools create --prefer-index=false --tag "$2" "$1" || return 1
  got=$(registry_digest "$2") || status=$?
  if [ "$status" -ne 0 ] || [ "$got" != "$want" ]; then
    echo "$2 is ${got:-unreadable}, not $want." >&2
    return 1
  fi
  echo "$2: $want"
}

# registry_move_latest IMAGE COMMIT BRANCH: points IMAGE:latest at IMAGE:COMMIT's digest,
# unless that would move it backwards (a re-run of an older commit's run, or two runs
# finishing out of order): COMMIT must be BRANCH's tip, or descend from the commit
# latest's image names. Needs BRANCH's history in the checkout (fetch-depth: 0).
registry_move_latest() {
  local image=$1 commit=$2 branch=$3 source tip revision status=0
  source=$(registry_digest "$image:$commit") || { echo "Could not read $image:$commit." >&2; return 1; }
  tip=$(retry git ls-remote --exit-code origin "refs/heads/$branch") || return 1
  tip=${tip%%[[:space:]]*}
  if [ "$commit" != "$tip" ]; then
    revision=$(registry_revision "$image:latest") || status=$?
    case $status in
      0)
        if [ -z "$revision" ] || ! git merge-base --is-ancestor "$revision" "$commit" 2> /dev/null; then
          echo "$commit is neither $branch's tip ($tip) nor a descendant of latest's commit (${revision:-unlabelled}); $image:latest stays."
          return 0
        fi
        ;;
      2) ;; # No latest yet.
      *) return 1 ;;
    esac
  fi
  registry_copy "$image@$source" "$image:latest"
}
