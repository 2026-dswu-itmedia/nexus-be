#!/usr/bin/env bash
set -euo pipefail

sha="${1:?Commit SHA required}"
archive="${2:?Image archive required}"
new_compose="${3:?Compose file required}"
[[ "$sha" =~ ^[0-9a-f]{40}$ ]] || { echo 'Invalid commit SHA' >&2; exit 2; }
image="nexus-api:$sha"

cd /opt/nexus
test -s "$archive"
test -s "$new_compose"
test -f .env.production
test -f .env
grep -q '^API_IMAGE=' .env

previous_image="$(sed -n 's/^API_IMAGE=//p' .env | tail -n 1)"
previous_env="$(mktemp /opt/nexus/.env.previous.XXXXXX)"
previous_compose="$(mktemp /opt/nexus/compose.prod.yml.previous.XXXXXX)"
cp .env "$previous_env"
cp compose.prod.yml "$previous_compose"

rollback() {
  local status=$?
  trap - ERR
  echo "Deployment failed; restoring $previous_image" >&2
  cp "$previous_env" .env
  cp "$previous_compose" compose.prod.yml
  API_IMAGE="$previous_image" docker compose -f compose.prod.yml up -d --wait --wait-timeout 120 api || true
  rm -f "$previous_env" "$previous_compose" .env.next
  exit "$status"
}
trap rollback ERR

gzip -dc "$archive" | docker load
rm -f "$archive"
install -m 644 "$new_compose" compose.prod.yml
API_IMAGE="$image" docker compose -f compose.prod.yml run --rm --no-deps -T api yarn migration:run:prod </dev/null
sed "s@^API_IMAGE=.*@API_IMAGE=$image@" .env > .env.next
mv .env.next .env
API_IMAGE="$image" docker compose -f compose.prod.yml up -d --wait --wait-timeout 120 api </dev/null
curl --fail --silent --show-error http://127.0.0.1:4000/api/artworks/health-check/reviews >/dev/null

trap - ERR
rm -f "$previous_env" "$previous_compose"
docker image prune -a -f --filter 'until=168h' >/dev/null || true
printf 'Deployed %s\n' "$image"
