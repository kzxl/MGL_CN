CREATE TABLE IF NOT EXISTS navigation_items (
  key TEXT PRIMARY KEY,
  position INTEGER NOT NULL,
  visible BOOLEAN NOT NULL DEFAULT TRUE,
  updated_at TIMESTAMPTZ NOT NULL
);

INSERT INTO navigation_items (key, position, visible, updated_at) VALUES
  ('home', 0, TRUE, NOW()),
  ('search', 1, TRUE, NOW()),
  ('events', 2, TRUE, NOW()),
  ('tournaments', 3, TRUE, NOW()),
  ('clubs', 4, TRUE, NOW()),
  ('club-stats', 5, TRUE, NOW()),
  ('community', 6, TRUE, NOW()),
  ('chat', 7, FALSE, NOW()),
  ('calendar', 8, TRUE, NOW()),
  ('tickets', 9, TRUE, NOW()),
  ('my-club', 10, TRUE, NOW()),
  ('mhc', 11, TRUE, NOW()),
  ('admin', 12, TRUE, NOW()),
  ('mhc-admin', 13, TRUE, NOW()),
  ('notifications', 14, TRUE, NOW()),
  ('profile', 15, TRUE, NOW())
ON CONFLICT (key) DO NOTHING;

INSERT INTO schema_migrations (version, name, applied_at)
VALUES (15, 'employee_navigation_config', NOW())
ON CONFLICT (version) DO NOTHING;
