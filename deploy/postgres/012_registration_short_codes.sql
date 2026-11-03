ALTER TABLE registrations ADD COLUMN IF NOT EXISTS short_code TEXT;

UPDATE registrations
   SET short_code = UPPER(SUBSTR(MD5(id), 1, 12))
 WHERE short_code IS NULL;

CREATE UNIQUE INDEX IF NOT EXISTS idx_registrations_short_code ON registrations(short_code);
