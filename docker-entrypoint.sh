#!/bin/sh
# The image's entrypoint, and the only place a deployment's environment enters the docs: the build
# reads none, so every environment runs the same image. It checks ENVIRONMENT, has nginx write it
# into every HTML page it serves (window.__DOCS_ENV__, read by website/src/runtimeEnv.ts), then
# runs the command. Without a valid ENVIRONMENT the container exits and never becomes ready.
set -eu

case "${ENVIRONMENT:-}" in
staging | production) ;;
*)
  echo "docs: ENVIRONMENT must be staging or production, not '${ENVIRONMENT:-}'" >&2
  exit 1
  ;;
esac

# Included by nginx.conf's server: the script goes right after <head>, ahead of Next's scripts.
cat >/etc/nginx/runtime-env.conf <<CONF
sub_filter '<head>' '<head><script>window.__DOCS_ENV__={"ENVIRONMENT":"${ENVIRONMENT}"}</script>';
sub_filter_once on;
CONF

exec "$@"
