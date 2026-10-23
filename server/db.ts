import { DatabaseSync } from 'node:sqlite'
import { SqliteDatabase } from './data-store.js'

export interface DatabaseOptions {
  path?: string
  seed?: boolean
}

export function createSqliteDatabase(options: DatabaseOptions = {}) {
  const database = new DatabaseSync(options.path ?? ':memory:')
  database.exec(`
    PRAGMA foreign_keys = ON;
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      employee_id TEXT UNIQUE NOT NULL,
      full_name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      department TEXT NOT NULL,
      job_title TEXT NOT NULL,
      site TEXT NOT NULL,
      roles TEXT NOT NULL,
      password_hash TEXT NOT NULL,
      completed_onboarding INTEGER NOT NULL DEFAULT 1,
      onboarding_data TEXT
    );
    CREATE TABLE IF NOT EXISTS events (
      id TEXT PRIMARY KEY,
      title TEXT NOT NULL,
      category TEXT NOT NULL,
      start_at TEXT NOT NULL,
      end_at TEXT NOT NULL,
      location TEXT NOT NULL,
      capacity INTEGER NOT NULL CHECK (capacity > 0),
      registered_count INTEGER NOT NULL DEFAULT 0,
      description TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'DRAFT',
      created_by TEXT NOT NULL REFERENCES users(id),
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS clubs (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      category TEXT NOT NULL,
      description TEXT NOT NULL,
      leader_name TEXT NOT NULL,
      member_count INTEGER NOT NULL DEFAULT 0,
      status TEXT NOT NULL DEFAULT 'ACTIVE'
    );
    CREATE TABLE IF NOT EXISTS registrations (
      id TEXT PRIMARY KEY,
      event_id TEXT NOT NULL REFERENCES events(id),
      user_id TEXT NOT NULL REFERENCES users(id),
      status TEXT NOT NULL,
      registered_at TEXT NOT NULL,
      checked_in_at TEXT,
      checked_in_by TEXT REFERENCES users(id),
      UNIQUE(event_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS refresh_sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      revoked_at TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_refresh_sessions_user_id ON refresh_sessions(user_id);
    CREATE TABLE IF NOT EXISTS approvals (
      id TEXT PRIMARY KEY,
      type TEXT NOT NULL,
      title TEXT NOT NULL,
      requester TEXT NOT NULL,
      detail TEXT NOT NULL,
      status TEXT NOT NULL DEFAULT 'PENDING',
      reviewed_by TEXT,
      reviewed_at TEXT,
      created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS club_memberships (
      club_id TEXT NOT NULL REFERENCES clubs(id), user_id TEXT NOT NULL REFERENCES users(id),
      joined_at TEXT NOT NULL, PRIMARY KEY (club_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS community_posts (
      id TEXT PRIMARY KEY, kind TEXT NOT NULL, author_name TEXT NOT NULL,
      author_department TEXT NOT NULL, title TEXT NOT NULL, content TEXT NOT NULL,
      image_url TEXT, club_id TEXT, club_name TEXT, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS community_comments (
      id TEXT PRIMARY KEY, post_id TEXT NOT NULL REFERENCES community_posts(id),
      author_name TEXT NOT NULL, content TEXT NOT NULL, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS community_likes (
      post_id TEXT NOT NULL REFERENCES community_posts(id), user_id TEXT NOT NULL REFERENCES users(id),
      PRIMARY KEY (post_id, user_id)
    );
    CREATE TABLE IF NOT EXISTS notifications (
      id TEXT PRIMARY KEY, user_id TEXT NOT NULL REFERENCES users(id), category TEXT NOT NULL,
      title TEXT NOT NULL, description TEXT NOT NULL, href TEXT NOT NULL,
      action_label TEXT NOT NULL, is_read INTEGER NOT NULL DEFAULT 0, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS appreciations (
      id TEXT PRIMARY KEY, from_name TEXT NOT NULL, to_employee_id TEXT NOT NULL,
      to_name TEXT NOT NULL, message TEXT NOT NULL, value TEXT NOT NULL, created_at TEXT NOT NULL
    );
    CREATE TABLE IF NOT EXISTS admin_settings (
      id INTEGER PRIMARY KEY CHECK (id = 1), email_notifications INTEGER NOT NULL,
      approval_digest INTEGER NOT NULL, automatic_checkin INTEGER NOT NULL,
      require_two_approvers INTEGER NOT NULL
    );
    CREATE TABLE IF NOT EXISTS sso_login_codes (
      code_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      used_at TEXT,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_sso_login_codes_expires_at ON sso_login_codes(expires_at);
  `)

  database
    .prepare('INSERT OR IGNORE INTO schema_migrations (version,name,applied_at) VALUES (1,?,?)')
    .run('initial_platform_schema', new Date().toISOString())
  database
    .prepare('INSERT OR IGNORE INTO schema_migrations (version,name,applied_at) VALUES (2,?,?)')
    .run('refresh_token_sessions', new Date().toISOString())

  // SQLite không hỗ trợ ADD COLUMN IF NOT EXISTS — kiểm tra pragma để nâng cấp DB cũ.
  const userColumns = database.prepare('PRAGMA table_info(users)').all() as Array<{ name: string }>
  if (!userColumns.some((column) => column.name === 'onboarding_data'))
    database.exec('ALTER TABLE users ADD COLUMN onboarding_data TEXT')
  const registrationColumns = database.prepare('PRAGMA table_info(registrations)').all() as Array<{
    name: string
  }>
  if (!registrationColumns.some((column) => column.name === 'checked_in_at'))
    database.exec('ALTER TABLE registrations ADD COLUMN checked_in_at TEXT')
  if (!registrationColumns.some((column) => column.name === 'checked_in_by'))
    database.exec('ALTER TABLE registrations ADD COLUMN checked_in_by TEXT')
  database
    .prepare('INSERT OR IGNORE INTO schema_migrations (version,name,applied_at) VALUES (3,?,?)')
    .run('registration_checkin_and_onboarding', new Date().toISOString())
  database
    .prepare('INSERT OR IGNORE INTO schema_migrations (version,name,applied_at) VALUES (4,?,?)')
    .run('single_sign_on_exchange_codes', new Date().toISOString())

  if (options.seed !== false) seedDatabase(database)
  database
    .prepare('DELETE FROM refresh_sessions WHERE expires_at <= ? OR revoked_at IS NOT NULL')
    .run(new Date().toISOString())
  return database
}

export function createDatabase(options: DatabaseOptions = {}) {
  return new SqliteDatabase(createSqliteDatabase(options))
}

function seedDatabase(database: DatabaseSync) {
  const userCount = database.prepare('SELECT COUNT(*) AS count FROM users').get() as {
    count: number
  }
  if (userCount.count > 0) return

  const insertUser = database.prepare(`INSERT INTO users
    (id, employee_id, full_name, email, department, job_title, site, roles, password_hash, completed_onboarding)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
  insertUser.run(
    'user-employee',
    'ML-2022-084',
    'Nguyễn Minh Anh',
    'minhanh@mylan.vn',
    'Ban Chuyển đổi số & Truyền thông nội bộ',
    'Product Designer',
    'KCN Long Đức, Trà Vinh',
    JSON.stringify(['EMPLOYEE']),
    'mock',
    0,
  )
  insertUser.run(
    'user-hr',
    'ML-HR-001',
    'Trần Thu Hà',
    'thuha@mylan.vn',
    'Ban Văn hóa Doanh nghiệp',
    'HR Culture Manager',
    'KCN Long Đức, Trà Vinh',
    JSON.stringify(['EMPLOYEE', 'HR']),
    'mock',
    1,
  )

  const insertEvent = database.prepare(`INSERT INTO events
    (id, title, category, start_at, end_at, location, capacity, registered_count, description, status, created_by, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
  insertEvent.run(
    'api-cau-long-2026',
    'Giải cầu lông Mỹ Lan Open 2026',
    'SPORTS',
    '2026-11-21T07:30:00+07:00',
    '2026-11-21T16:30:00+07:00',
    'Nhà thi đấu Đa năng Mỹ Lan',
    96,
    80,
    'Giải đấu nội bộ kết nối các khối.',
    'PUBLISHED',
    'user-hr',
    '2026-09-10T08:00:00+07:00',
  )
  insertEvent.run(
    'api-ai-workshop-2026',
    'Workshop ứng dụng Generative AI',
    'LEARNING',
    '2026-12-04T14:00:00+07:00',
    '2026-12-04T16:30:00+07:00',
    'Hội trường Sen Trắng',
    50,
    38,
    'Ứng dụng AI an toàn trong công việc.',
    'PUBLISHED',
    'user-hr',
    '2026-09-18T08:00:00+07:00',
  )

  const insertApproval = database.prepare(
    'INSERT INTO approvals (id, type, title, requester, detail, status, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)',
  )
  insertApproval.run(
    'approval-club-chess',
    'CLUB',
    'CLB Cờ vua & Tư duy chiến thuật',
    'Đỗ Hoàng Minh',
    '12 thành viên sáng lập',
    'PENDING',
    '2026-09-24T08:10:00+07:00',
  )
  insertApproval.run(
    'approval-budget',
    'BUDGET',
    'Kinh phí quý IV · CLB Cầu lông',
    'Lê Hữu Phước',
    '12.500.000 VNĐ',
    'PENDING',
    '2026-09-24T07:20:00+07:00',
  )

  const insertClub = database.prepare(
    'INSERT INTO clubs (id,name,category,description,leader_name,member_count,status) VALUES (?,?,?,?,?,?,?)',
  )
  insertClub.run(
    'cau-long-chien-binh',
    'CLB Cầu lông Chiến Binh',
    'SPORT',
    'Rèn luyện thể lực và tinh thần đồng đội.',
    'Đỗ Hoàng Minh',
    78,
    'ACTIVE',
  )
  insertClub.run(
    'sach-tra',
    'CLB Sách & Trà Mỹ Lan',
    'LEARNING',
    'Không gian đọc sách và kết nối chân thành.',
    'Nguyên Nguyễn',
    112,
    'ACTIVE',
  )
  database
    .prepare('INSERT INTO club_memberships (club_id,user_id,joined_at) VALUES (?,?,?)')
    .run('cau-long-chien-binh', 'user-employee', '2026-09-01T08:00:00+07:00')

  const insertPost = database.prepare(
    'INSERT INTO community_posts (id,kind,author_name,author_department,title,content,image_url,club_id,club_name,created_at) VALUES (?,?,?,?,?,?,?,?,?,?)',
  )
  insertPost.run(
    'post-green',
    'RECAP',
    'Mỹ Lan Green Life',
    'CLB Green Life',
    'Hành trình 48 giờ tại Rừng ngập mặn Duyên Hải',
    'Cảm ơn 128 đồng nghiệp đã cùng tham gia hành trình phủ xanh Trà Vinh.',
    '/assets/brand/community-default.png',
    'green-life',
    'Mỹ Lan Green Life',
    '2026-09-22T08:30:00+07:00',
  )
  insertPost.run(
    'post-production',
    'STORY',
    'Phòng Sản xuất Quang điện',
    'Khối Sản xuất',
    'Nụ cười tan ca',
    'Thành quả hôm nay đến từ sự phối hợp và tinh thần không bỏ cuộc.',
    '/assets/brand/event-default.png',
    null,
    null,
    '2026-09-21T16:20:00+07:00',
  )
  database
    .prepare('INSERT INTO community_likes (post_id,user_id) VALUES (?,?)')
    .run('post-production', 'user-employee')

  const insertNotification = database.prepare(
    'INSERT INTO notifications (id,user_id,category,title,description,href,action_label,is_read,created_at) VALUES (?,?,?,?,?,?,?,?,?)',
  )
  insertNotification.run(
    'notification-1',
    'user-employee',
    'APPRECIATION',
    'Đặng Quốc Bảo đã gửi lời cảm ơn bạn',
    'Cảm ơn bạn đã hỗ trợ đội truyền thông.',
    '/profile#appreciations',
    'Xem lời cảm ơn',
    0,
    '2026-09-24T10:45:00+07:00',
  )
  insertNotification.run(
    'notification-2',
    'user-employee',
    'EVENT',
    'Nhắc nhở sự kiện sắp diễn ra',
    'Sự kiện bắt đầu lúc 15:00.',
    '/events/api-ai-workshop-2026',
    'Xem chi tiết',
    0,
    '2026-09-24T10:15:00+07:00',
  )
  database
    .prepare(
      'INSERT INTO appreciations (id,from_name,to_employee_id,to_name,message,value,created_at) VALUES (?,?,?,?,?,?,?)',
    )
    .run(
      'thanks-1',
      'Chú Ba Tám',
      'ML-2022-084',
      'Nguyễn Minh Anh',
      'Cảm ơn cháu đã luôn chủ động hỗ trợ đồng nghiệp.',
      'Tận tâm & Sáng tạo',
      '2026-09-20T09:00:00+07:00',
    )
  database
    .prepare(
      'INSERT INTO admin_settings (id,email_notifications,approval_digest,automatic_checkin,require_two_approvers) VALUES (1,1,1,1,0)',
    )
    .run()
}

export type { AppDatabase } from './data-store.js'
