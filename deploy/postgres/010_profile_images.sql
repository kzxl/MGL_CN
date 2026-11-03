ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_url TEXT;
ALTER TABLE users ADD COLUMN IF NOT EXISTS avatar_source TEXT NOT NULL DEFAULT 'MLG';
ALTER TABLE users ADD COLUMN IF NOT EXISTS cover_url TEXT;

UPDATE community_posts
SET image_url = REPLACE(image_url, '.png', '.webp')
WHERE image_url IN ('/assets/brand/community-default.png', '/assets/brand/event-default.png');

INSERT INTO schema_migrations (version, name, applied_at)
VALUES (9, 'user_profile_images', NOW())
ON CONFLICT (version) DO NOTHING;
