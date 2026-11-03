ALTER TABLE users ADD COLUMN IF NOT EXISTS company TEXT NOT NULL DEFAULT 'Mỹ Lan Group';
ALTER TABLE clubs ADD COLUMN IF NOT EXISTS mhc_eligible BOOLEAN NOT NULL DEFAULT FALSE;
ALTER TABLE club_memberships ADD COLUMN IF NOT EXISTS source TEXT NOT NULL DEFAULT 'SELF';

CREATE TABLE IF NOT EXISTS mhc_members (
  id TEXT PRIMARY KEY,
  user_id TEXT UNIQUE NOT NULL REFERENCES users(id),
  status TEXT NOT NULL DEFAULT 'ACTIVE',
  joined_at TIMESTAMPTZ NOT NULL,
  left_at TIMESTAMPTZ,
  reason_in TEXT,
  reason_out TEXT,
  sport TEXT,
  notes TEXT,
  screening_year INTEGER,
  created_by TEXT REFERENCES users(id),
  updated_at TIMESTAMPTZ NOT NULL
);

CREATE TABLE IF NOT EXISTS mhc_club_assignments (
  id TEXT PRIMARY KEY,
  member_id TEXT NOT NULL REFERENCES mhc_members(id),
  club_id TEXT NOT NULL REFERENCES clubs(id),
  started_at TIMESTAMPTZ NOT NULL,
  ended_at TIMESTAMPTZ,
  assigned_by TEXT REFERENCES users(id),
  reason TEXT
);
CREATE INDEX IF NOT EXISTS idx_mhc_assignments_member ON mhc_club_assignments(member_id);

CREATE TABLE IF NOT EXISTS mhc_screening_records (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  year INTEGER NOT NULL,
  risk_level TEXT,
  eligible BOOLEAN NOT NULL DEFAULT TRUE,
  reason TEXT,
  screened_at TIMESTAMPTZ NOT NULL,
  created_by TEXT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_mhc_screening_user ON mhc_screening_records(user_id);

CREATE TABLE IF NOT EXISTS club_sessions (
  id TEXT PRIMARY KEY,
  club_id TEXT NOT NULL REFERENCES clubs(id),
  title TEXT NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  location TEXT NOT NULL,
  topic TEXT,
  coach TEXT,
  mhc_required BOOLEAN NOT NULL DEFAULT FALSE,
  status TEXT NOT NULL DEFAULT 'SCHEDULED',
  created_by TEXT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_club_sessions_club_start ON club_sessions(club_id, starts_at);

CREATE TABLE IF NOT EXISTS session_attendance (
  id TEXT PRIMARY KEY,
  session_id TEXT NOT NULL REFERENCES club_sessions(id),
  user_id TEXT NOT NULL REFERENCES users(id),
  status TEXT NOT NULL,
  reason TEXT,
  recorded_by TEXT REFERENCES users(id),
  recorded_at TIMESTAMPTZ NOT NULL,
  source TEXT NOT NULL DEFAULT 'MANUAL',
  UNIQUE(session_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_session_attendance_user ON session_attendance(user_id);

CREATE TABLE IF NOT EXISTS audit_logs (
  id TEXT PRIMARY KEY,
  actor_id TEXT REFERENCES users(id),
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  detail TEXT,
  created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_created ON audit_logs(created_at);

UPDATE clubs SET mhc_eligible=TRUE WHERE category='SPORT';
