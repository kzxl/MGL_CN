#!/usr/bin/env sh
set -eu

NODE_ENV=production node dist-server/postgres-maintenance.js migrate
exec env NODE_ENV=production node dist-server/index.js
