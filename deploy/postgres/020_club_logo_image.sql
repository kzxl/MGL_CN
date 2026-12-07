ALTER TABLE clubs ADD COLUMN IF NOT EXISTS logo_url TEXT;

INSERT INTO schema_migrations (version, name, applied_at)
VALUES (19, 'club_logo_image', NOW())
ON CONFLICT (version) DO NOTHING;
