import './env.js'
import { createApp } from './app.js'
import { ensureApprovedClubs } from './club-provisioning.js'
import { PostgresDatabase } from './data-store.js'
import { assertValidServerEnv } from './env.js'

assertValidServerEnv()

const port = Number(process.env.API_PORT ?? 8787)
const database =
  process.env.DATABASE_DRIVER === 'postgres'
    ? new PostgresDatabase(
        process.env.DATABASE_URL ??
          (() => {
            throw new Error('DATABASE_URL is required when DATABASE_DRIVER=postgres')
          })(),
      )
    : (await import('./db.js')).createDatabase({
        path: process.env.DATABASE_PATH ?? 'mylan-connect.sqlite',
        seed: process.env.SEED_DEMO !== 'false',
      })
await ensureApprovedClubs(database)
const server = createApp(database).listen(port, () => {
  process.stdout.write(`Mỹ Lan Connect API: http://localhost:${port}\n`)
})

async function shutdown() {
  server.close()
  await database.close()
}

process.on('SIGTERM', () => void shutdown())
process.on('SIGINT', () => void shutdown())
