/**
 * Xóa dữ liệu seed/demo khỏi database hiện tại.
 *
 * Mặc định chỉ in cảnh báo. Chạy thật:
 *   npx tsx scripts/clean-demo-data.ts --yes
 *
 * Trước khi xóa, script tạo bản backup SQLite trong backups/.
 */
import { mkdirSync } from 'node:fs'
import { join } from 'node:path'

import '../server/env.js'
import { cleanDemoData } from '../server/demo-cleanup.js'
import { createDatabase } from '../server/db.js'

const apply = process.argv.includes('--yes')
const database = createDatabase({
  path: process.env.DATABASE_PATH ?? 'mylan-connect.sqlite',
  seed: false,
})

try {
  if (!apply) {
    process.stdout.write(
      'Chưa thay đổi dữ liệu. Chạy lại với --yes để backup và xóa dữ liệu demo.\n',
    )
  } else {
    if (database.kind === 'sqlite') {
      mkdirSync('backups', { recursive: true })
      const stamp = new Date().toISOString().replace(/[:.]/g, '-')
      const backupPath = join('backups', `mylan-connect-pre-clean-${stamp}.sqlite`)
      const escaped = backupPath.replace(/'/g, "''")
      await database.run(`VACUUM INTO '${escaped}'`)
      process.stdout.write(`Backup: ${backupPath}\n`)
    } else {
      process.stdout.write(
        'Cảnh báo: database không phải SQLite. Hãy chạy pg_dump trước khi cleanup.\n',
      )
    }

    const result = await cleanDemoData(database)
    process.stdout.write(`${JSON.stringify({ deleted: result.deleted }, null, 2)}\n`)
  }
} finally {
  await database.close()
}
