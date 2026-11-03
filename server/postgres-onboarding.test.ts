// @vitest-environment node
import { readFileSync, readdirSync } from 'node:fs'
import path from 'node:path'
import request from 'supertest'
import pg from 'pg'
import { describe, expect, it } from 'vitest'

import { createApp } from './app.js'
import { PostgresDatabase } from './data-store.js'

const { Client } = pg
const connectionString = process.env.TEST_DATABASE_URL

const migrationsDirectory = path.resolve('deploy/postgres')

/** Chạy toàn bộ migration như postgres-maintenance để test độc lập với dist-server. */
async function migrate(client: pg.Client) {
  await client.query(`
    CREATE TABLE IF NOT EXISTS schema_migrations (
      version INTEGER PRIMARY KEY,
      name TEXT NOT NULL,
      applied_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )
  `)
  const files = readdirSync(migrationsDirectory)
    .filter((file) => /^\d+_.+\.sql$/.test(file))
    .sort()
  for (const file of files) {
    const version = Number(file.split('_', 1)[0])
    const exists = await client.query('SELECT 1 FROM schema_migrations WHERE version=$1', [version])
    if (exists.rowCount) continue
    await client.query('BEGIN')
    try {
      await client.query(readFileSync(path.join(migrationsDirectory, file), 'utf8'))
      await client.query('INSERT INTO schema_migrations (version,name) VALUES ($1,$2)', [
        version,
        file,
      ])
      await client.query('COMMIT')
    } catch (error) {
      await client.query('ROLLBACK')
      throw error
    }
  }
}

describe.skipIf(!connectionString)('PostgreSQL onboarding', () => {
  it('ghi completed_onboarding dạng BOOLEAN thật', async () => {
    const client = new Client({ connectionString })
    await client.connect()
    try {
      await migrate(client)
      await client.query(
        "UPDATE users SET completed_onboarding=FALSE,onboarding_data=NULL WHERE id='user-employee'",
      )

      const database = new PostgresDatabase(connectionString as string)
      try {
        const app = createApp(database)
        const login = await request(app)
          .post('/api/auth/mock-login')
          .send({ employeeId: 'ML-2022-084' })
        expect(login.status).toBe(200)
        const token = (login.body as { token: string }).token
        const saved = await request(app)
          .post('/api/auth/onboarding')
          .set('Authorization', `Bearer ${token}`)
          .send({ interests: ['Sách & Trà'], timeSlots: [], communitySuggestions: [] })
        expect(saved.status).toBe(200)
      } finally {
        await database.close()
      }

      const row = await client.query<{ completed_onboarding: boolean }>(
        "SELECT completed_onboarding FROM users WHERE id='user-employee'",
      )
      expect(row.rows[0]?.completed_onboarding).toBe(true)
    } finally {
      await client.end()
    }
  }, 120_000)
})
