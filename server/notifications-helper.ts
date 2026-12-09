import { randomUUID } from 'node:crypto'

import type { AppDatabase } from './db.js'

export interface NotificationPayload {
  category: 'APPRECIATION' | 'EVENT' | 'CLUB' | 'COMMUNITY' | 'MHC' | 'SYSTEM'
  title: string
  description: string
  href: string
  actionLabel: string
}

/** Gửi thông báo cho danh sách userId (tự động loại trùng và chạy trong 1 transaction). */
export async function notifyUsers(
  database: AppDatabase,
  userIds: string[],
  payload: NotificationPayload,
) {
  const uniqueIds = Array.from(new Set(userIds.filter((id) => Boolean(id && id.trim()))))
  if (uniqueIds.length === 0) return

  const createdAt = new Date().toISOString()
  await database.transaction(async (tx) => {
    for (const userId of uniqueIds) {
      await tx.run(
        `INSERT INTO notifications (id,user_id,category,title,description,href,action_label,is_read,created_at)
         VALUES (?,?,?,?,?,?,?,0,?)`,
        [
          `notif-${randomUUID()}`,
          userId,
          payload.category,
          payload.title,
          payload.description,
          payload.href,
          payload.actionLabel,
          createdAt,
        ],
      )
    }
  })
}

/** Gửi thông báo cho toàn bộ Quản trị viên (ADMIN) và Nhân sự (HR). */
export async function notifyAdminsAndHr(
  database: AppDatabase,
  excludeUserId: string | null,
  payload: NotificationPayload,
) {
  const rows = await database.all<{ id: string; roles: string }>(
    "SELECT id, roles FROM users WHERE status='ACTIVE' AND (roles LIKE '%ADMIN%' OR roles LIKE '%HR%')",
  )
  const targetIds = rows
    .filter((row) => row.id !== excludeUserId)
    .filter((row) => {
      try {
        const roles = JSON.parse(row.roles) as string[]
        return Array.isArray(roles) && (roles.includes('ADMIN') || roles.includes('HR'))
      } catch {
        return false
      }
    })
    .map((row) => row.id)

  await notifyUsers(database, targetIds, payload)
}

/** Gửi thông báo cho toàn bộ nhân viên đang hoạt động (trừ người thao tác). */
export async function notifyAllActiveUsers(
  database: AppDatabase,
  excludeUserId: string | null,
  payload: NotificationPayload,
) {
  const rows = await database.all<{ id: string }>(
    "SELECT id FROM users WHERE status='ACTIVE'",
  )
  const targetIds = rows.map((row) => row.id).filter((id) => id !== excludeUserId)
  await notifyUsers(database, targetIds, payload)
}
