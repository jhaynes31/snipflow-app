#!/usr/bin/env bash
# Local test rig: a local Postgres (cluster "16 main", database fdm/fdm) behind the
# Neon shim, a stand-in for the Anthropic API, plus the built site on :3000 with a
# known admin password. Nothing here touches a real service.
#   scripts/test/rig.sh up     start shim + site in the background (builds first)
#   scripts/test/rig.sh down   stop them
set -euo pipefail
cd "$(dirname "$0")/../.."
RUN=.run; mkdir -p "$RUN"
export DATABASE_URL="${TEST_DATABASE_URL:-postgres://fdm:fdm@127.0.0.1:5432/fdm}"
export NEON_LOCAL_ENDPOINT="http://127.0.0.1:4455/sql"
export ADMIN_PASSWORD="${TEST_ADMIN_PASSWORD:-smoke-pass-123}"
export AUTH_SECRET="${TEST_AUTH_SECRET:-smoke-secret}"
export ANTHROPIC_BASE_URL="http://127.0.0.1:4456"
export ANTHROPIC_API_KEY="${TEST_ANTHROPIC_API_KEY:-mock-key}"
# The sandbox has no DNS, so the lead form's "does this domain receive mail" check is switched off here only.
export MAIL_DOMAIN_CHECK="off"
case "${1:-up}" in
  up)
    pg_lsclusters | grep -q "online" || pg_ctlcluster 16 main start
    [ -d dist/server ] || bun run build
    bun run scripts/test/neon-shim.ts > "$RUN/shim.log" 2>&1 & echo $! > "$RUN/shim.pid"
    bun run scripts/test/anthropic-mock.ts > "$RUN/mock.log" 2>&1 & echo $! > "$RUN/mock.pid"
    bun run scripts/test/mini-server.ts > "$RUN/site.log" 2>&1 & echo $! > "$RUN/site.pid"
    for _ in $(seq 1 40); do curl -s -o /dev/null http://127.0.0.1:3000/ && break; sleep 0.5; done
    echo "rig up: site http://127.0.0.1:3000 (password $ADMIN_PASSWORD), neon shim :4455, anthropic mock :4456"
    ;;
  down)
    for p in shim mock site; do [ -f "$RUN/$p.pid" ] && kill "$(cat "$RUN/$p.pid")" 2>/dev/null || true; rm -f "$RUN/$p.pid"; done
    echo "rig down"
    ;;
esac
