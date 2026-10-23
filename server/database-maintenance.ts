import { DatabaseSync } from 'node:sqlite'
import path from 'node:path'

function escapeSqlString(value: string) {
  return value.replaceAll("'", "''")
}

const command = process.argv[2]
const databasePath = path.resolve(process.env.DATABASE_PATH ?? 'mylan-connect.sqlite')

if (command === 'integrity') {
  const database = new DatabaseSync(databasePath, { readOnly: true })
  const result = database.prepare('PRAGMA integrity_check').get() as { integrity_check: string }
  database.close()
  if (result.integrity_check !== 'ok') {
    process.stderr.write(`Database integrity check failed: ${result.integrity_check}\n`)
    process.exit(1)
  }
  process.stdout.write('Database integrity: ok\n')
} else if (command === 'backup') {
  const destination = process.argv[3]
  if (!destination) {
    process.stderr.write('Usage: database-maintenance backup <destination.sqlite>\n')
    process.exit(2)
  }
  const database = new DatabaseSync(databasePath)
  database.exec(`VACUUM INTO '${escapeSqlString(path.resolve(destination))}'`)
  database.close()
  process.stdout.write(`Database backup created: ${path.resolve(destination)}\n`)
} else if (command === 'verify-file') {
  const source = process.argv[3]
  if (!source) {
    process.stderr.write('Usage: database-maintenance verify-file <source.sqlite>\n')
    process.exit(2)
  }
  const database = new DatabaseSync(path.resolve(source), { readOnly: true })
  const integrity = database.prepare('PRAGMA integrity_check').get() as { integrity_check: string }
  const migration = database
    .prepare('SELECT MAX(version) AS version FROM schema_migrations')
    .get() as {
    version: number | null
  }
  database.close()
  if (integrity.integrity_check !== 'ok' || (migration.version ?? 0) < 2) {
    process.stderr.write('Backup file is invalid or uses an unsupported schema.\n')
    process.exit(1)
  }
  process.stdout.write(`Backup verified: schema ${migration.version}\n`)
} else {
  process.stderr.write('Commands: integrity | backup <file> | verify-file <file>\n')
  process.exit(2)
}
