ALTER TABLE approvals ADD COLUMN IF NOT EXISTS payload TEXT;
ALTER TABLE approvals ADD COLUMN IF NOT EXISTS created_club_id TEXT REFERENCES clubs(id);

INSERT INTO schema_migrations (version, name, applied_at)
VALUES (16, 'approval_club_provisioning', NOW())
ON CONFLICT (version) DO NOTHING;
