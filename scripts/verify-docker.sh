#!/usr/bin/env bash
# Run from the project root on a machine with Docker and registry access.
set -euo pipefail
fail_if() { if "$@"; then echo "FAIL: $*"; exit 1; fi; }
[ -f .env ] || cp .env.example .env
set -a; . ./.env; set +a
docker compose config -q
docker compose build
trap 'docker compose down -v' EXIT
docker compose up -d --wait --wait-timeout 120
B="http://localhost:${FRONTEND_PORT:-8080}"
curl -fsS "$B/" >/dev/null
curl -fsS "$B/train" >/dev/null
curl -fsS "$B/health" | grep -q ok
curl -sI "$B/" | grep -qi '^x-robots-tag: noindex'
[ "$(curl -s -o /dev/null -w '%{http_code}' "$B/assets/missing.js")" = "404" ]
fail_if docker compose exec -T frontend sh -c 'test "$(id -u)" = 0'
docker compose restart
docker compose up -d --wait --wait-timeout 120
echo 'docker verification passed'
