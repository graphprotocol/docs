#!/bin/sh
# Checks that the docs image takes its environment at runtime (docker-entrypoint.sh):
# - the image's configuration names no environment;
# - for staging and production, the container serves pages that carry that environment right
#   after <head> (window.__DOCS_ENV__);
# - without ENVIRONMENT, or with a value other than those two, the container exits instead.
# Usage: check-runtime-env.sh IMAGE (DOCKER selects the client; docker by default).
set -eu

image="$1"
docker="${DOCKER:-docker}"
container=""

fail() {
  echo "check-runtime-env: $*" >&2
  exit 1
}

cleanup() {
  if [ -n "$container" ]; then "$docker" rm -f "$container" >/dev/null; fi
}
trap cleanup EXIT

config_env=$("$docker" image inspect --format '{{range .Config.Env}}{{println .}}{{end}}' "$image")
if printf '%s\n' "$config_env" | grep -E '^(ENVIRONMENT|ORIGIN)='; then
  fail "the image sets an environment's value"
fi

for environment in staging production; do
  # nginx binds port 80 as uid 101, which the runtime must allow; the sysctl states that here.
  container=$("$docker" run -d --sysctl net.ipv4.ip_unprivileged_port_start=0 -e ENVIRONMENT="$environment" -p 127.0.0.1::80 "$image")
  port=$("$docker" port "$container" 80/tcp | head -n 1 | sed 's/.*://')
  expected="<head><script>window.__DOCS_ENV__={\"ENVIRONMENT\":\"$environment\"}</script>"
  for path in /docs/en/ /docs/en/about/; do
    page=""
    attempt=0
    until page=$(curl -fsS "http://127.0.0.1:$port$path"); do
      attempt=$((attempt + 1))
      [ "$attempt" -lt 30 ] || fail "$environment: no answer on $path"
      sleep 1
    done
    case "$page" in
    *"$expected"*) echo "check-runtime-env: $environment: $path carries its environment" ;;
    *) fail "$environment: $path does not start its <head> with $expected" ;;
    esac
  done
  "$docker" rm -f "$container" >/dev/null
  container=""
done

if "$docker" run --rm "$image" true; then
  fail "the container started without ENVIRONMENT"
fi
for value in "" local prod; do
  if "$docker" run --rm -e ENVIRONMENT="$value" "$image" true; then
    fail "the container started with ENVIRONMENT='$value'"
  fi
done
echo "check-runtime-env: without a valid ENVIRONMENT the container exits"
