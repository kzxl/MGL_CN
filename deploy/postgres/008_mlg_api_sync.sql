CREATE TABLE IF NOT EXISTS mlg_sessions (
  user_id TEXT PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
  employee_code TEXT NOT NULL,
  mlg_employee_id INTEGER,
  access_token_enc TEXT NOT NULL,
  refresh_token_enc TEXT,
  access_expires_at TIMESTAMPTZ,
  refresh_expires_at TIMESTAMPTZ,
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS mlg_sync_map (
  local_type TEXT NOT NULL,
  local_id TEXT NOT NULL,
  mlg_type TEXT NOT NULL,
  mlg_id TEXT,
  synced_at TIMESTAMPTZ NOT NULL,
  PRIMARY KEY (local_type, local_id)
);

INSERT INTO schema_migrations (version, name, applied_at)
VALUES (7, 'mlg_api_sessions_and_sync_map', NOW())
ON CONFLICT (version) DO NOTHING;
