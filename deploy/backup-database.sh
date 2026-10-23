#!/usr/bin/env bash
set -euo pipefail

project_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
backup_dir="$project_dir/backups"
timestamp=$(date -u +'%Y%m%dT%H%M%SZ')
filename="mylan-connect-$timestamp.sqlite"
container_path="/data/backups/$filename"

mkdir -p "$backup_dir"
cd "$project_dir"

docker compose exec -T api mkdir -p /data/backups
docker compose exec -T api node dist-server/database-maintenance.js backup "$container_path"
docker compose cp "api:$container_path" "$backup_dir/$filename"
node dist-server/database-maintenance.js verify-file "$backup_dir/$filename"

printf 'Backup ready: %s\n' "$backup_dir/$filename"
