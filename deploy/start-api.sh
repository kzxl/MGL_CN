#!/usr/bin/env sh
set -eu

node dist-server/postgres-maintenance.js migrate
exec node dist-server/index.js
