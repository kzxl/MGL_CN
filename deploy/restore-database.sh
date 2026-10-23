#!/usr/bin/env bash
set -euo pipefail

project_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
source_file=${1:-}
confirmation=${2:-}

if [[ -z "$source_file" || "$confirmation" != "--confirm" ]]; then
  printf 'Usage: npm run db:restore -- /absolute/path/to/backup.sqlite --confirm\n' >&2
  exit 2
fi

source_file=$(realpath "$source_file")
cd "$project_dir"
node dist-server/database-maintenance.js verify-file "$source_file"

# Preserve the current database before replacing it.
bash deploy/backup-database.sh
docker compose cp "$source_file" api:/data/restore.sqlite
docker compose stop api
docker compose run --rm --no-deps api sh -lc \
  'cp /data/restore.sqlite /data/mylan-connect.sqlite && rm -f /data/mylan-connect.sqlite-wal /data/mylan-connect.sqlite-shm /data/restore.sqlite'
docker compose start api

for attempt in $(seq 1 30); do
  if curl --fail --silent http://127.0.0.1:8081/api/health/ready >/dev/null; then
    printf 'Database restored and API is ready.\n'
    exit 0
  fi
  sleep 1
done

printf 'Restore completed but API readiness check failed. Inspect docker compose logs api.\n' >&2
exit 1
