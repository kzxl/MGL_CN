import type { Express } from 'express'
import { z } from 'zod'

import { requireAuth, requireRole } from './auth.js'
import type { AppDatabase } from './data-store.js'
import { defaultEmployeeNavVisibility, EMPLOYEE_NAV_KEYS } from './navigation-defaults.js'

type NavigationRow = {
  key: string
  position: number
  visible: number | boolean
}

const knownKeys = new Set<string>(EMPLOYEE_NAV_KEYS)

const navigationInput = z.object({
  items: z
    .array(
      z.object({
        key: z.string().trim().min(1).max(40),
        visible: z.boolean(),
      }),
    )
    .min(1)
    .max(50),
})

async function readNavigation(database: AppDatabase) {
  const rows = await database.all<NavigationRow>(
    'SELECT key,position,visible FROM navigation_items ORDER BY position ASC, key ASC',
  )
  const knownRows = rows.filter((row) => knownKeys.has(row.key))
  const seen = new Set(knownRows.map((row) => row.key))
  const result = knownRows.map((row) => ({
    key: row.key,
    visible: row.visible === true || Number(row.visible) === 1,
  }))
  for (const key of EMPLOYEE_NAV_KEYS) {
    if (seen.has(key)) continue
    result.push({ key, visible: defaultEmployeeNavVisibility(key) })
  }
  return result
}

export function registerNavigationRoutes(app: Express, database: AppDatabase) {
  app.get('/api/navigation', requireAuth, async (_request, response) => {
    return response.json({ data: await readNavigation(database) })
  })

  app.put(
    '/api/admin/navigation',
    requireAuth,
    requireRole('HR', 'ADMIN'),
    async (request, response) => {
      const parsed = navigationInput.safeParse(request.body)
      if (!parsed.success) return response.status(400).json({ error: 'VALIDATION_ERROR' })

      const unknown = parsed.data.items.find((item) => !knownKeys.has(item.key))
      if (unknown)
        return response.status(400).json({
          error: 'UNKNOWN_NAV_KEY',
          message: `Danh mục không hợp lệ: ${unknown.key}`,
        })

      const existing = new Map<string, boolean>(
        (await readNavigation(database)).map((item) => [item.key, item.visible]),
      )
      const requested = new Map<string, boolean>()
      for (const item of parsed.data.items) {
        if (!requested.has(item.key)) requested.set(item.key, item.visible)
      }
      const orderedKeys = [
        ...requested.keys(),
        ...EMPLOYEE_NAV_KEYS.filter((key) => !requested.has(key)),
      ]
      const updatedAt = new Date().toISOString()

      await database.transaction(async (transaction) => {
        await transaction.run('DELETE FROM navigation_items')
        for (const [position, key] of orderedKeys.entries()) {
          const visible =
            requested.get(key) ?? existing.get(key) ?? defaultEmployeeNavVisibility(key)
          await transaction.run(
            'INSERT INTO navigation_items (key,position,visible,updated_at) VALUES (?,?,?,?)',
            [key, position, visible ? 1 : 0, updatedAt],
          )
        }
      })

      return response.json({ data: await readNavigation(database) })
    },
  )
}
