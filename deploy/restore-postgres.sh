#!/usr/bin/env bash
set -euo pipefail

project_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
source_file=${1:-}
confirmation=${2:-}

if [[ -z "$source_file" || "$confirmation" != "--confirm" ]]; then
  printf 'Usage: npm run db:restore -- /absolute/path/to/backup.dump --confirm\n' >&2
  exit 2
fi

source_file=$(realpath "$source_file")
if [[ ! -s "$source_file" ]]; then
  printf 'Backup does not exist or is empty: %s\n' "$source_file" >&2
  exit 1
fi

cd "$project_dir"
docker compose exec -T postgres sh -lc 'pg_restore --list' <"$source_file" >/dev/null

# Keep a recoverable copy of the current database before replacing it.
bash deploy/backup-postgres.sh
docker compose stop api

restore_status=0
docker compose exec -T postgres sh -lc \
  'pg_restore --clean --if-exists --no-owner --no-privileges --exit-on-error -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  <"$source_file" || restore_status=$?

docker compose start api
if [[ "$restore_status" -ne 0 ]]; then
  printf 'PostgreSQL restore failed. API was restarted; inspect the latest safety backup.\n' >&2
  exit "$restore_status"
fi

for attempt in $(seq 1 30); do
  if curl --fail --silent http://127.0.0.1:8081/api/health/ready >/dev/null; then
    printf 'PostgreSQL restored and API is ready.\n'
    exit 0
  fi
  sleep 1
done

printf 'Restore completed but API readiness check failed. Inspect docker compose logs api.\n' >&2
exit 1
