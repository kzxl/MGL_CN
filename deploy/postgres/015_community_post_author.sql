ALTER TABLE community_posts
  ADD COLUMN IF NOT EXISTS author_user_id TEXT REFERENCES users(id) ON DELETE SET NULL;

UPDATE community_posts
SET author_user_id = (
  SELECT u.id FROM users u
  WHERE u.full_name = community_posts.author_name
    AND u.department = community_posts.author_department
  LIMIT 1
)
WHERE author_user_id IS NULL
  AND (
    SELECT COUNT(*) FROM users u
    WHERE u.full_name = community_posts.author_name
      AND u.department = community_posts.author_department
  ) = 1;

INSERT INTO schema_migrations (version, name, applied_at)
VALUES (14, 'community_post_author', NOW())
ON CONFLICT (version) DO NOTHING;
