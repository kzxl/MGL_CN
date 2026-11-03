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
const port = Number(process.env.E2E_API_PORT ?? 8799)

mkdirSync(dirname(databasePath), { recursive: true })
for (const suffix of ['', '-shm', '-wal']) rmSync(`${databasePath}${suffix}`, { force: true })

process.env.NODE_ENV = 'test'
process.env.ALLOW_MOCK_LOGIN = 'true'
process.env.DATABASE_PATH = databasePath
process.env.API_PORT = String(port)

const { assertValidServerEnv } = await import('../server/env.js')
const { createApp } = await import('../server/app.js')
const { createDatabase } = await import('../server/db.js')

assertValidServerEnv()

const database = createDatabase({ path: databasePath })
const server = createApp(database).listen(port, () => {
  process.stdout.write(`E2E API: http://127.0.0.1:${port} (${databasePath})\n`)
})

async function shutdown() {
  server.close()
  await database.close()
}

process.on('SIGTERM', () => void shutdown())
process.on('SIGINT', () => void shutdown())
