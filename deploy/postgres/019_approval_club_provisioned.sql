ALTER TABLE approvals ADD COLUMN IF NOT EXISTS club_provisioned INTEGER NOT NULL DEFAULT 0;
UPDATE approvals SET club_provisioned = 1 WHERE created_club_id IS NOT NULL;

INSERT INTO schema_migrations (version, name, applied_at)
VALUES (18, 'approval_club_provisioned', NOW())
ON CONFLICT (version) DO NOTHING;
