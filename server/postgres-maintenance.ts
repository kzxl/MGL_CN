import './env.js'
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import pg from 'pg'

const { Client } = pg
const command = process.argv[2]
const connectionString = process.env.DATABASE_URL

if (!connectionString) {
  process.stderr.write('DATABASE_URL is required.\n')
  process.exit(2)
}

const client = new Client({ connectionString })
await client.connect()

const importTables = [
  'users',
  'events',
  'clubs',
  'registrations',
  'refresh_sessions',
  'approvals',
  'club_memberships',
  'community_posts',
  'community_comments',
  'community_likes',
  'notifications',
  'appreciations',
  'admin_settings',
  'mhc_members',
  'mhc_club_assignments',
  'mhc_screening_records',
  'club_sessions',
  'session_attendance',
  'mhc_meetings',
  'mhc_meeting_attendance',
  'mhc_training_logs',
  'mlg_sessions',
  'mlg_sync_map',
  'audit_logs',
] as const

const booleanColumns = new Set([
  'completed_onboarding',
  'roles_override',
  'is_read',
  'email_notifications',
  'approval_digest',
  'automatic_checkin',
  'require_two_approvers',
  'mhc_eligible',
  'mhc_required',
  'eligible',
])

function postgresValue(column: string, value: unknown) {
  if (booleanColumns.has(column)) return Boolean(value)
  if (column === 'roles' && typeof value === 'string') return JSON.stringify(JSON.parse(value))
  return value
}

function comparableValue(column: string, value: unknown) {
  if (value instanceof Date) return value.toISOString()
  if ((column.endsWith('_at') || column === 'expires_at') && typeof value === 'string')
    return new Date(value).toISOString()
  if (booleanColumns.has(column)) return Boolean(value)
  if (column === 'roles' || column === 'onboarding_data') {
    if (value === null || value === undefined) return null
    const parsed: unknown = typeof value === 'string' ? (JSON.parse(value) as unknown) : value
    return JSON.stringify(parsed)
  }
  return value
}

function comparableRows(records: Array<Record<string, unknown>>) {
  return records
    .map((record) =>
      Object.fromEntries(
        Object.entries(record).map(([column, value]) => [column, comparableValue(column, value)]),
      ),
    )
    .sort((left, right) => JSON.stringify(left).localeCompare(JSON.stringify(right)))
}

try {
  if (command === 'health') {
    const result = await client.query<{ database: string; server_time: Date }>(
      'SELECT current_database() AS database, NOW() AS server_time',
    )
    process.stdout.write(`PostgreSQL ready: ${result.rows[0]?.database}\n`)
  } else if (command === 'migrate') {
    await client.query("SELECT pg_advisory_lock(hashtext('mylan-connect-migrations'))")
    await client.query(`
      CREATE TABLE IF NOT EXISTS schema_migrations (
        version INTEGER PRIMARY KEY,
        name TEXT NOT NULL,
        applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
      )
    `)
    const migrationsDirectory = path.resolve('deploy/postgres')
    const files = readdirSync(migrationsDirectory)
      .filter((file) => /^\d+_.+\.sql$/.test(file))
      .sort()
    for (const file of files) {
      const version = Number(file.split('_', 1)[0])
      const exists = await client.query('SELECT 1 FROM schema_migrations WHERE version=$1', [
        version,
      ])
      if (exists.rowCount) continue
      // Seed MHC demo chỉ chạy khi bật cờ rõ ràng; production mặc định migrate sạch.
      if (file === '006_seed_mhc_development.sql' && process.env.SEED_MHC_DEMO !== 'true') {
        process.stdout.write(`Skipped migration ${file} (seed dev tắt)\n`)
        continue
      }
      await client.query('BEGIN')
      try {
        await client.query(readFileSync(path.join(migrationsDirectory, file), 'utf8'))
        await client.query('INSERT INTO schema_migrations (version,name) VALUES ($1,$2)', [
          version,
          file,
        ])
        await client.query('COMMIT')
        process.stdout.write(`Applied migration ${file}\n`)
      } catch (error) {
        await client.query('ROLLBACK')
        process.stderr.write(
          `Migration failed: ${file}: ${error instanceof Error ? error.message : String(error)}\n`,
        )
        throw error
      }
    }
    process.stdout.write('PostgreSQL migrations are up to date.\n')
  } else if (command === 'import-sqlite') {
    const { DatabaseSync } = await import('node:sqlite')
    const sqlite = new DatabaseSync(
      path.resolve(process.env.DATABASE_PATH ?? 'mylan-connect.sqlite'),
      {
        readOnly: true,
      },
    )
    await client.query('BEGIN')
    try {
      await client.query(`TRUNCATE ${importTables.join(', ')} RESTART IDENTITY CASCADE`)
      for (const table of importTables) {
        const records = sqlite.prepare(`SELECT * FROM ${table}`).all() as Array<
          Record<string, unknown>
        >
        for (const record of records) {
          const columns = Object.keys(record)
          const placeholders = columns.map((_column, index) => `$${index + 1}`).join(',')
          const values = columns.map((column) => postgresValue(column, record[column]))
          await client.query(
            `INSERT INTO ${table} (${columns.join(',')}) VALUES (${placeholders})`,
            values,
          )
        }
        process.stdout.write(`Imported ${records.length} rows into ${table}\n`)
      }
      await client.query('COMMIT')
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      sqlite.close()
    }
  } else if (command === 'verify-parity') {
    const { DatabaseSync } = await import('node:sqlite')
    const sqlite = new DatabaseSync(
      path.resolve(process.env.DATABASE_PATH ?? 'mylan-connect.sqlite'),
      { readOnly: true },
    )
    try {
      let mismatches = 0
      for (const table of importTables) {
        const sqliteRows = comparableRows(sqlite.prepare(`SELECT * FROM ${table}`).all())
        const postgresRows = comparableRows(
          (await client.query<Record<string, unknown>>(`SELECT * FROM ${table}`)).rows,
        )
        const matches = JSON.stringify(sqliteRows) === JSON.stringify(postgresRows)
        if (!matches) mismatches += 1
        process.stdout.write(
          `${matches ? 'OK' : 'MISMATCH'} ${table}: sqlite=${sqliteRows.length} postgres=${postgresRows.length}\n`,
        )
      }
      if (mismatches > 0) {
        process.stderr.write(`Parity check failed for ${mismatches} table(s).\n`)
        process.exitCode = 1
      } else {
        process.stdout.write('SQLite and PostgreSQL data are in parity.\n')
      }
    } finally {
      sqlite.close()
    }
  } else {
    process.stderr.write('Commands: health | migrate | import-sqlite | verify-parity\n')
    process.exitCode = 2
  }
} finally {
  await client.end()
}
