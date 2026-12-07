/**
 * Import danh bạ nhân viên đang làm việc từ MLG API vào database hiện tại.
 *
 *   npx tsx scripts/import-employee-directory.ts --employee-code=MLG00890
 *
 * Tài khoản được chỉ định phải đã đăng nhập MLG và còn session mlgapi hợp lệ.
 * Script không in thông tin cá nhân, chỉ in số lượng bản ghi.
 */
import '../server/env.js'
import { createDatabase } from '../server/db.js'
import { importMlgEmployeeDirectory } from '../server/mlg-directory.js'

const employeeCodeArg = process.argv.find((arg) => arg.startsWith('--employee-code='))
const employeeCode = (
  employeeCodeArg?.slice('--employee-code='.length) ??
  process.env.MLG_IMPORT_EMPLOYEE_CODE ??
  'MLG00890'
)
  .trim()
  .toUpperCase()

const database = createDatabase({
  path: process.env.DATABASE_PATH ?? 'mylan-connect.sqlite',
  seed: false,
})

try {
  const actor = await database.get<{ id: string }>('SELECT id FROM users WHERE employee_id=?', [
    employeeCode,
  ])
  if (!actor) {
    throw new Error(
      `Không tìm thấy ${employeeCode} trong database. Hãy đăng nhập tài khoản này trước.`,
    )
  }
  const result = await importMlgEmployeeDirectory(database, actor.id)
  process.stdout.write(`${JSON.stringify(result, null, 2)}\n`)
} finally {
  await database.close()
}
