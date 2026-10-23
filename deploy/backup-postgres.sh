#!/usr/bin/env bash
set -euo pipefail

project_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
backup_dir="$project_dir/backups"
timestamp=$(date -u +'%Y%m%dT%H%M%SZ')
filename="mylan-connect-postgres-$timestamp.dump"
destination="$backup_dir/$filename"

mkdir -p "$backup_dir"
cd "$project_dir"

docker compose exec -T postgres sh -lc \
  'pg_dump --format=custom --no-owner --no-privileges -U "$POSTGRES_USER" -d "$POSTGRES_DB"' \
  >"$destination"

if [[ ! -s "$destination" ]]; then
  printf 'PostgreSQL backup is empty: %s\n' "$destination" >&2
  exit 1
fi

docker compose exec -T postgres sh -lc \
  'pg_restore --list' <"$destination" >/dev/null

printf 'PostgreSQL backup ready: %s\n' "$destination"
