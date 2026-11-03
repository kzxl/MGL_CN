CREATE TABLE IF NOT EXISTS mhc_meetings (
  id TEXT PRIMARY KEY,
  title TEXT NOT NULL,
  starts_at TIMESTAMPTZ NOT NULL,
  ends_at TIMESTAMPTZ NOT NULL,
  location TEXT NOT NULL,
  notes TEXT,
  status TEXT NOT NULL DEFAULT 'SCHEDULED',
  created_by TEXT REFERENCES users(id),
  created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_mhc_meetings_start ON mhc_meetings(starts_at);

CREATE TABLE IF NOT EXISTS mhc_meeting_attendance (
  id TEXT PRIMARY KEY,
  meeting_id TEXT NOT NULL REFERENCES mhc_meetings(id) ON DELETE CASCADE,
  user_id TEXT NOT NULL REFERENCES users(id),
  status TEXT NOT NULL,
  reason TEXT,
  recorded_by TEXT REFERENCES users(id),
  recorded_at TIMESTAMPTZ NOT NULL,
  UNIQUE(meeting_id, user_id)
);
CREATE INDEX IF NOT EXISTS idx_mhc_meeting_attendance_meeting ON mhc_meeting_attendance(meeting_id);

CREATE TABLE IF NOT EXISTS mhc_training_logs (
  id TEXT PRIMARY KEY,
  user_id TEXT NOT NULL REFERENCES users(id),
  training_date DATE NOT NULL,
  duration_minutes INTEGER NOT NULL CHECK (duration_minutes > 0),
  activity TEXT NOT NULL,
  location TEXT,
  notes TEXT,
  source TEXT NOT NULL DEFAULT 'SELF',
  created_at TIMESTAMPTZ NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_mhc_training_logs_user_date ON mhc_training_logs(user_id, training_date);

INSERT INTO schema_migrations (version, name, applied_at)
VALUES (6, 'mhc_meetings_and_training_logs', NOW())
ON CONFLICT (version) DO NOTHING;
