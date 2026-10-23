import type { DatabaseSync, SQLInputValue } from 'node:sqlite'
import pg from 'pg'

const { Pool, types } = pg
types.setTypeParser(20, Number)

export interface RunResult {
  changes: number
}

export interface AppDatabase {
  kind: 'sqlite' | 'postgres'
  all<T extends Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T[]>
  get<T extends Record<string, unknown>>(sql: string, params?: unknown[]): Promise<T | undefined>
  run(sql: string, params?: unknown[]): Promise<RunResult>
  transaction<T>(work: (database: AppDatabase) => Promise<T>): Promise<T>
  readiness(): Promise<{ database: string; schemaVersion: number }>
  close(): Promise<void>
}

export class SqliteDatabase implements AppDatabase {
  readonly kind = 'sqlite' as const

  constructor(private readonly database: DatabaseSync) {}

  private values(params: unknown[]): SQLInputValue[] {
    return params.map((value) => {
      if (typeof value === 'boolean') return Number(value)
      if (
        value === null ||
        typeof value === 'string' ||
        typeof value === 'number' ||
        typeof value === 'bigint'
      )
        return value
      throw new TypeError('Unsupported SQLite parameter')
    })
  }

  all<T extends Record<string, unknown>>(sql: string, params: unknown[] = []) {
    return Promise.resolve(this.database.prepare(sql).all(...this.values(params)) as T[])
  }

  get<T extends Record<string, unknown>>(sql: string, params: unknown[] = []) {
    return Promise.resolve(this.database.prepare(sql).get(...this.values(params)) as T | undefined)
  }

  run(sql: string, params: unknown[] = []) {
    const result = this.database.prepare(sql).run(...this.values(params))
    return Promise.resolve({ changes: Number(result.changes) })
  }

  async transaction<T>(work: (database: AppDatabase) => Promise<T>): Promise<T> {
    this.database.exec('BEGIN')
    try {
      const result = await work(this)
      this.database.exec('COMMIT')
      return result
    } catch (error) {
      this.database.exec('ROLLBACK')
      throw error
    }
  }

  readiness() {
    const integrity = this.database.prepare('PRAGMA quick_check').get() as { quick_check: string }
    const migration = this.database
      .prepare('SELECT MAX(version) AS version FROM schema_migrations')
      .get() as { version: number | null }
    return Promise.resolve({
      database: integrity.quick_check,
      schemaVersion: migration.version ?? 0,
    })
  }

  close() {
    this.database.close()
    return Promise.resolve()
  }
}

function postgresSql(sql: string) {
  let parameter = 0
  return sql
    .replace(/\?/g, () => `$${++parameter}`)
    .replace(/MAX\(([^,]+),\s*0\)/gi, 'GREATEST($1, 0)')
    .replace(/is_read\s*=\s*1/gi, 'is_read=TRUE')
}

function normalizePostgresRow<T extends Record<string, unknown>>(row: T): T {
  return Object.fromEntries(
    Object.entries(row).map(([key, value]) => {
      if (value instanceof Date) return [key, value.toISOString()]
      if (key === 'roles' && Array.isArray(value)) return [key, JSON.stringify(value)]
      if (typeof value === 'boolean') return [key, Number(value)]
      return [key, value]
    }),
  ) as T
}

type Queryable = Pick<pg.Pool, 'query'> | Pick<pg.PoolClient, 'query'>

class PostgresTransactionDatabase implements AppDatabase {
  readonly kind = 'postgres' as const

  constructor(protected readonly client: Queryable) {}

  async all<T extends Record<string, unknown>>(sql: string, params: unknown[] = []) {
    const result = await this.client.query<T>(postgresSql(sql), params)
    return result.rows.map(normalizePostgresRow)
  }

  async get<T extends Record<string, unknown>>(sql: string, params: unknown[] = []) {
    return (await this.all<T>(sql, params))[0]
  }

  async run(sql: string, params: unknown[] = []) {
    const result = await this.client.query(postgresSql(sql), params)
    return { changes: result.rowCount ?? 0 }
  }

  async transaction<T>(work: (database: AppDatabase) => Promise<T>): Promise<T> {
    return work(this)
  }

  async readiness() {
    const migration = await this.get<{ version: number | null }>(
      'SELECT MAX(version) AS version FROM schema_migrations',
    )
    await this.client.query('SELECT 1')
    return { database: 'ok', schemaVersion: migration?.version ?? 0 }
  }

  async close() {}
}

export class PostgresDatabase extends PostgresTransactionDatabase {
  private readonly pool: pg.Pool

  constructor(connectionString: string) {
    const pool = new Pool({ connectionString })
    super(pool)
    this.pool = pool
  }

  override async transaction<T>(work: (database: AppDatabase) => Promise<T>): Promise<T> {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      const result = await work(new PostgresTransactionDatabase(client))
      await client.query('COMMIT')
      return result
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    } finally {
      client.release()
    }
  }

  override async close() {
    await this.pool.end()
  }
}
