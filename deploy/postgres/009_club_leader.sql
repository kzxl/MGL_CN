ALTER TABLE clubs ADD COLUMN IF NOT EXISTS leader_user_id TEXT REFERENCES users(id);

-- Đưa tài khoản demo về mã MLG thật nếu DB đã được seed từ bản cũ.
UPDATE users SET employee_id = 'MLG00033'
WHERE id = 'user-mhc-1' AND employee_id = 'ML-2020-033'
  AND NOT EXISTS (SELECT 1 FROM users WHERE employee_id = 'MLG00033');

UPDATE users SET employee_id = 'MLG00060'
WHERE id = 'user-mhc-2' AND employee_id = 'ML-2020-060'
  AND NOT EXISTS (SELECT 1 FROM users WHERE employee_id = 'MLG00060');

UPDATE users SET employee_id = 'MLG00532'
WHERE id = 'user-mhc-3' AND employee_id = 'ML-2019-052'
  AND NOT EXISTS (SELECT 1 FROM users WHERE employee_id = 'MLG00532');

UPDATE users SET employee_id = 'MLG00179'
WHERE id = 'user-mhc-4' AND employee_id = 'ML-2019-179'
  AND NOT EXISTS (SELECT 1 FROM users WHERE employee_id = 'MLG00179');

INSERT INTO schema_migrations (version, name, applied_at)
VALUES (8, 'club_leader_user', NOW())
ON CONFLICT (version) DO NOTHING;
