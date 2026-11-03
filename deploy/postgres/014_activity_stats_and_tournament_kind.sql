ALTER TABLE tournaments
  ADD COLUMN IF NOT EXISTS kind TEXT NOT NULL DEFAULT 'SPORTS_FESTIVAL';

INSERT INTO schema_migrations (version, name, applied_at)
VALUES (13, 'club_activity_stats_and_tournament_kind', NOW())
ON CONFLICT (version) DO NOTHING;
