CREATE TABLE IF NOT EXISTS tournaments (
  id TEXT PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL,
  scope TEXT NOT NULL CHECK (scope IN ('COMPANY','CLUB')),
  club_id TEXT REFERENCES clubs(id),
  location TEXT NOT NULL,
  registration_deadline TEXT NOT NULL,
  starts_at TEXT NOT NULL,
  ends_at TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'REGISTRATION'
    CHECK (status IN ('REGISTRATION','ONGOING','COMPLETED','CANCELLED')),
  created_by TEXT NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tournaments_scope ON tournaments(scope, club_id);

CREATE TABLE IF NOT EXISTS tournament_sports (
  id TEXT PRIMARY KEY,
  tournament_id TEXT NOT NULL REFERENCES tournaments(id) ON DELETE CASCADE,
  name TEXT NOT NULL,
  participant_type TEXT NOT NULL CHECK (participant_type IN ('INDIVIDUAL','TEAM')),
  format TEXT NOT NULL
    CHECK (format IN ('ROUND_ROBIN','KNOCKOUT','GROUP_KNOCKOUT','SWISS')),
  team_size INTEGER NOT NULL DEFAULT 1,
  max_participants INTEGER,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tournament_sports_tournament ON tournament_sports(tournament_id);

CREATE TABLE IF NOT EXISTS tournament_participants (
  id TEXT PRIMARY KEY,
  sport_id TEXT NOT NULL REFERENCES tournament_sports(id) ON DELETE CASCADE,
  kind TEXT NOT NULL CHECK (kind IN ('INDIVIDUAL','TEAM')),
  user_id TEXT REFERENCES users(id),
  team_name TEXT,
  captain_user_id TEXT REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'APPROVED'
    CHECK (status IN ('PENDING','APPROVED','WITHDRAWN')),
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tournament_participants_sport ON tournament_participants(sport_id);

CREATE TABLE IF NOT EXISTS tournament_team_members (
  id TEXT PRIMARY KEY,
  participant_id TEXT NOT NULL REFERENCES tournament_participants(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id),
  role TEXT NOT NULL DEFAULT 'MEMBER',
  added_at TEXT NOT NULL,
  UNIQUE(participant_id, user_id)
);

CREATE TABLE IF NOT EXISTS tournament_matches (
  id TEXT PRIMARY KEY,
  sport_id TEXT NOT NULL REFERENCES tournament_sports(id) ON DELETE CASCADE,
  round INTEGER NOT NULL,
  group_name TEXT,
  match_no INTEGER NOT NULL,
  participant_a_id TEXT REFERENCES tournament_participants(id),
  participant_b_id TEXT REFERENCES tournament_participants(id),
  starts_at TEXT,
  location TEXT,
  score_a INTEGER,
  score_b INTEGER,
  status TEXT NOT NULL DEFAULT 'SCHEDULED'
    CHECK (status IN ('SCHEDULED','COMPLETED')),
  winner_id TEXT REFERENCES tournament_participants(id),
  created_at TEXT NOT NULL,
  updated_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_tournament_matches_sport ON tournament_matches(sport_id, round);

INSERT INTO schema_migrations (version, name, applied_at)
VALUES (10, 'tournaments', NOW())
ON CONFLICT (version) DO NOTHING;
