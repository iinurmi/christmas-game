#!/usr/bin/env bash
# Builds the production image, starts it, checks it, and removes it again.
set -euo pipefail
cd "$(dirname "$0")/.."
COMPOSE=(docker compose -p tonttu-smoketest -f docker-compose.local.yml)
URL=http://localhost:3201
FAIL=0
check() { if eval "$2" >/dev/null 2>&1; then echo "  ✅ $1"; else echo "  ❌ $1"; FAIL=1; fi; }
trap '"${COMPOSE[@]}" down -v --remove-orphans >/dev/null 2>&1 || true' EXIT
docker info >/dev/null 2>&1 || { echo "Docker is not running. Start Docker Desktop and try again."; exit 1; }
"${COMPOSE[@]}" up -d --build
for _ in $(seq 1 30); do curl -fsS "$URL/healthz" >/dev/null 2>&1 && break; sleep 1; done
check "game answers" 'curl -fsS $URL/healthz'
check "page loads" 'curl -fsS $URL/ | grep -q "Tonttu Rush"'
check "security headers" 'curl -sSI $URL/ | grep -qi "content-security-policy"'
check "a room can be created" 'curl -fsS -H "Content-Type: application/json" -d "{\"name\":\"Smoke\"}" $URL/api/rooms | grep -q token'
check "runs as non-root" '[ "$("${COMPOSE[@]}" exec -T server id -u | tr -d "\r")" != 0 ]'
check "app files are read-only" '! "${COMPOSE[@]}" exec -T server sh -c "touch /app/hack"'
exit $FAIL
