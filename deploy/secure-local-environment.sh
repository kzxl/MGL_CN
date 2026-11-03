#!/usr/bin/env bash
set -euo pipefail

project_dir=$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)
env_file="$project_dir/.env"
postgres_user=${POSTGRES_USER:-mylan}
jwt_secret=$(openssl rand -hex 48)
postgres_password=$(openssl rand -hex 32)
# Giữ khóa mã hóa token MLG cũ nếu đã có để không mất token đang lưu mã hóa.
existing_mlg_key=$(awk -F= '/^MLG_TOKEN_ENCRYPTION_KEY=/{sub(/^[^=]*=/,""); print; exit}' "$env_file" 2>/dev/null || true)
mlg_encryption_key=${existing_mlg_key:-$(openssl rand -hex 48)}

cd "$project_dir"
if [[ ! -f "$env_file" ]]; then
  printf 'Missing .env file.\n' >&2
  exit 1
fi

docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U "$postgres_user" -d postgres \
  -c "ALTER ROLE \"$postgres_user\" WITH PASSWORD '$postgres_password';" >/dev/null

temporary_file=$(mktemp)
awk '!/^JWT_SECRET=|^POSTGRES_PASSWORD=|^MLG_TOKEN_ENCRYPTION_KEY=/' "$env_file" >"$temporary_file"
printf '\nJWT_SECRET=%s\nPOSTGRES_PASSWORD=%s\nMLG_TOKEN_ENCRYPTION_KEY=%s\n' \
  "$jwt_secret" "$postgres_password" "$mlg_encryption_key" >>"$temporary_file"
chmod 600 "$temporary_file"
mv "$temporary_file" "$env_file"

docker compose up -d --force-recreate api web
printf 'Local production secrets rotated; values are stored only in .env.\n'
