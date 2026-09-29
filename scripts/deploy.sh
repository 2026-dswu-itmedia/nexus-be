#!/usr/bin/env bash
set -euo pipefail
cd /opt/nexus
export API_IMAGE="$1"
test -f .env.production
docker compose -f compose.prod.yml pull api
docker compose -f compose.prod.yml run --rm --no-deps api yarn migration:run:prod
docker compose -f compose.prod.yml up -d --wait --wait-timeout 120 api
printf 'Deployed %s\n' "$API_IMAGE"
