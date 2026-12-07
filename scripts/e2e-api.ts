/**
 * API server riêng cho Playwright E2E.
 *
 * - Dùng file SQLite tách biệt, xóa sạch trước mỗi lần chạy.
 * - Bật mock login để test được các tài khoản seed mà không gọi MLG auth thật.
 * - Không dùng database dev/production.
 */
import { mkdirSync, rmSync } from 'node:fs'
import { dirname, resolve } from 'node:path'
import { fileURLToPath } from 'node:url'

import '../server/env.js'

const projectRoot = fileURLToPath(new URL('..', import.meta.url))
const databasePath = resolve(
  projectRoot,
  process.env.E2E_DB_PATH ?? '.e2e/mylan-connect-e2e.sqlite',
)
const uploadDir = resolve(projectRoot, '.e2e/uploads')
const port = Number(process.env.E2E_API_PORT ?? 8799)

mkdirSync(dirname(databasePath), { recursive: true })
rmSync(uploadDir, { recursive: true, force: true })
mkdirSync(uploadDir, { recursive: true })
for (const suffix of ['', '-shm', '-wal']) rmSync(`${databasePath}${suffix}`, { force: true })

process.env.NODE_ENV = 'test'
process.env.ALLOW_MOCK_LOGIN = 'true'
process.env.SEED_DEMO = 'true'
process.env.SEED_MHC_DEMO = 'true'
process.env.DATABASE_PATH = databasePath
process.env.API_PORT = String(port)
process.env.UPLOAD_DIR = uploadDir

const { assertValidServerEnv } = await import('../server/env.js')
const { createApp } = await import('../server/app.js')
const { createDatabase } = await import('../server/db.js')
const { ensureApprovedClubs } = await import('../server/club-provisioning.js')

assertValidServerEnv()

const database = createDatabase({ path: databasePath, seed: true })
await ensureApprovedClubs(database)

// Tài khoản riêng cho test thông báo, tránh dùng chung rate limit với lifecycle.
const notificationUser = await database.get<{ id: string }>(
  "SELECT id FROM users WHERE employee_id='MLG00060'",
)
if (notificationUser) {
  const notificationSeed = [
    [
      'e2e-notification-event',
      notificationUser.id,
      'EVENT',
      'Nhắc nhở E2E: sự kiện sắp diễn ra',
      'Sự kiện kiểm thử bắt đầu lúc 15:00.',
      '/events',
      'Xem chi tiết',
      0,
      '2026-11-05T10:15:00+07:00',
    ],
    [
      'e2e-notification-thanks',
      notificationUser.id,
      'APPRECIATION',
      'Đồng nghiệp E2E gửi lời cảm ơn',
      'Cảm ơn bạn đã hỗ trợ đội dự án.',
      '/profile#appreciations',
      'Xem lời cảm ơn',
      0,
      '2026-11-05T09:45:00+07:00',
    ],
    [
      'e2e-notification-club',
      notificationUser.id,
      'CLUB',
      'CLB E2E có buổi sinh hoạt mới',
      'Lịch sinh hoạt cập nhật lúc 16:30 thứ Năm.',
      '/clubs',
      'Xem câu lạc bộ',
      0,
      '2026-11-05T08:00:00+07:00',
    ],
  ] as const
  for (const notification of notificationSeed)
    await database.run(
      `INSERT OR IGNORE INTO notifications
         (id,user_id,category,title,description,href,action_label,is_read,created_at)
       VALUES (?,?,?,?,?,?,?,?,?)`,
      [...notification],
    )
}

// Tài khoản ADMIN riêng cho test CRUD, không dùng chung rate limit với HR.
await database.run(
  `INSERT OR IGNORE INTO users
     (id,employee_id,full_name,email,department,job_title,site,company,roles,roles_override,
      env_roles,password_hash,completed_onboarding)
   VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?)`,
  [
    'user-e2e-admin',
    'MLG-E2E-ADMIN',
    'E2E Admin',
    'e2e-admin@mylan.local',
    'IT',
    'Quản trị hệ thống',
    'MLG',
    'Mỹ Lan Group',
    JSON.stringify(['EMPLOYEE', 'HR', 'ADMIN']),
    0,
    null,
    'external:e2e',
    1,
  ],
)

const server = createApp(database).listen(port, () => {
  process.stdout.write(`E2E API: http://127.0.0.1:${port} (${databasePath})\n`)
})

async function shutdown() {
  server.close()
  await database.close()
}

process.on('SIGTERM', () => void shutdown())
process.on('SIGINT', () => void shutdown())
