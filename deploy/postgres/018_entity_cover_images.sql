ALTER TABLE events ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE clubs ADD COLUMN IF NOT EXISTS image_url TEXT;
ALTER TABLE tournaments ADD COLUMN IF NOT EXISTS image_url TEXT;

INSERT INTO schema_migrations (version, name, applied_at)
VALUES (17, 'entity_cover_images', NOW())
ON CONFLICT (version) DO NOTHING;
