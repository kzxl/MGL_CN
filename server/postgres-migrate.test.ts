// @vitest-environment node
import { execFileSync } from 'node:child_process'
import { readFileSync } from 'node:fs'
import path from 'node:path'
import { describe, expect, it } from 'vitest'

const seedFile = path.resolve('deploy/postgres/006_seed_mhc_development.sql')
const seedSql = readFileSync(seedFile, 'utf8')

/** Tách các dòng VALUES của một câu INSERT đơn giản; tôn trọng chuỗi trong dấu nháy đơn. */
function insertRows(sql: string, table: string): string[][] {
  const statement = sql
    .split(';')
    .map((part) => part.trim())
    .find((part) => new RegExp(`^INSERT INTO ${table}\\b`, 'i').test(part))
  if (!statement) return []
  const valuesIndex = statement.search(/\bVALUES\b/i)
  if (valuesIndex === -1) return []
  const values = statement.slice(valuesIndex)
  const rows: string[][] = []
  let field = ''
  let row: string[] = []
  let inString = false
  let depth = 0
  for (let index = 0; index < values.length; index += 1) {
    const char = values[index]
    if (inString) {
      field += char
      if (char === "'" && values[index + 1] === "'") {
        field += "'"
        index += 1
      } else if (char === "'") {
        inString = false
      }
      continue
    }
    if (char === "'") {
      inString = true
      field += char
    } else if (char === '(') {
      depth += 1
      if (depth === 1) {
        row = []
        field = ''
      } else {
        field += char
      }
    } else if (char === ')') {
      depth -= 1
      if (depth === 0) {
        row.push(field.trim())
        rows.push(row)
        field = ''
      } else {
        field += char
      }
    } else if (char === ',' && depth === 1) {
      row.push(field.trim())
      field = ''
    } else if (depth >= 1) {
      field += char
    }
  }
  return rows
}

function textValue(raw: string): string {
  return raw.replace(/^'/, '').replace(/'$/, '').replace(/''/g, "'")
}

describe('PostgreSQL seed MHC', () => {
  it('mọi club_id được tham chiếu trong seed đều có CLB tương ứng', () => {
    const clubRows = insertRows(seedSql, 'clubs')
    const insertedClubIds = new Set(clubRows.map((row) => textValue(row[0])))
    expect(insertedClubIds.size).toBeGreaterThan(0)

    const referenced: Array<{ table: string; clubId: string }> = []
    for (const row of insertRows(seedSql, 'club_memberships'))
      referenced.push({ table: 'club_memberships', clubId: textValue(row[0]) })
    for (const row of insertRows(seedSql, 'mhc_club_assignments'))
      referenced.push({ table: 'mhc_club_assignments', clubId: textValue(row[2]) })
    for (const row of insertRows(seedSql, 'club_sessions'))
      referenced.push({ table: 'club_sessions', clubId: textValue(row[1]) })

    expect(referenced.length).toBeGreaterThan(0)
    const missing = referenced.filter((row) => !insertedClubIds.has(row.clubId))
    expect(missing).toEqual([])
  })

  it('seed có đủ CLB Cầu lông và Sách & Trà mà các bảng khác tham chiếu', () => {
    const clubIds = insertRows(seedSql, 'clubs').map((row) => textValue(row[0]))
    expect(clubIds).toEqual(expect.arrayContaining(['cau-long-chien-binh', 'sach-tra']))
  })
})

const testDatabaseUrl = process.env.TEST_DATABASE_URL
describe.skipIf(!testDatabaseUrl)('PostgreSQL migrate tích hợp', () => {
  it('chạy migrate hai lần liên tiếp không lỗi (cần dist-server đã build)', () => {
    const options = {
      env: { ...process.env, DATABASE_URL: testDatabaseUrl },
      shell: process.platform === 'win32',
      stdio: 'pipe' as const,
      timeout: 120_000,
    }
    expect(() => execFileSync('npm', ['run', 'db:postgres:migrate'], options)).not.toThrow()
    expect(() => execFileSync('npm', ['run', 'db:postgres:migrate'], options)).not.toThrow()
  }, 180_000)
})
