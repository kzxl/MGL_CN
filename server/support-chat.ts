import { randomUUID } from 'node:crypto'
import type { Express, NextFunction, Request, Response } from 'express'
import { z } from 'zod'

import { getAuth, requireAuth } from './auth.js'
import type { AppDatabase } from './data-store.js'

class SupportChatError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code = 'SUPPORT_CHAT_ERROR',
  ) {
    super(message)
    this.name = 'SupportChatError'
  }
}

function nowIso() {
  return new Date().toISOString()
}

function truthy(value: unknown) {
  return value === true || value === 1 || value === '1'
}

function route(handler: (request: Request, response: Response) => Promise<unknown>) {
  return async (request: Request, response: Response, next: NextFunction) => {
    try {
      await handler(request, response)
    } catch (error) {
      if (error instanceof SupportChatError) {
        response.status(error.status).json({ error: error.code, message: error.message })
        return
      }
      next(error)
    }
  }
}

async function ensureSupportThreadForUser(database: AppDatabase, userId: string): Promise<string> {
  const existing = await database.get<{ id: string }>(
    'SELECT id FROM support_threads WHERE user_id=?',
    [userId],
  )
  if (existing) return existing.id
  const id = `support-${userId}`
  const now = nowIso()
  await database.run(
    `INSERT OR IGNORE INTO support_threads (id, user_id, status, created_at, updated_at)
     VALUES (?, ?, 'OPEN', ?, ?)`,
    [id, userId, now, now],
  )
  return id
}

const sendSupportMessageInput = z
  .object({
    content: z.string().trim().max(2000).optional().default(''),
    imageUrl: z
      .string()
      .trim()
      .refine(
        (val) => !val || val.startsWith('/uploads/') || val.startsWith('/assets/'),
        'Đường dẫn ảnh không hợp lệ.',
      )
      .nullable()
      .optional(),
  })
  .refine((data) => Boolean(data.content.trim() || data.imageUrl), {
    message: 'Vui lòng nhập nội dung cần hỗ trợ hoặc đính kèm hình ảnh.',
  })

export function registerSupportChatRoutes(app: Express, database: AppDatabase) {
  app.get(
    '/api/support/threads',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const isAdminHr = auth.roles.includes('ADMIN') || auth.roles.includes('HR')

      if (!isAdminHr) {
        await ensureSupportThreadForUser(database, auth.id)
      }

      const rows = isAdminHr
        ? await database.all<{
            id: string
            user_id: string
            status: string
            created_at: string
            updated_at: string
            employee_id: string
            full_name: string
            department: string
            company: string
            avatar_url: string | null
            last_read_at: string | null
          }>(
            `SELECT t.id, t.user_id, t.status, t.created_at, t.updated_at,
                    u.employee_id, u.full_name, u.department, u.company, u.avatar_url,
                    rd.last_read_at
             FROM support_threads t
             JOIN users u ON u.id = t.user_id
             LEFT JOIN support_reads rd ON rd.thread_id = t.id AND rd.user_id = ?
             WHERE EXISTS (SELECT 1 FROM support_messages m WHERE m.thread_id = t.id)
                OR t.user_id = ?
             ORDER BY t.updated_at DESC`,
            [auth.id, auth.id],
          )
        : await database.all<{
            id: string
            user_id: string
            status: string
            created_at: string
            updated_at: string
            employee_id: string
            full_name: string
            department: string
            company: string
            avatar_url: string | null
            last_read_at: string | null
          }>(
            `SELECT t.id, t.user_id, t.status, t.created_at, t.updated_at,
                    u.employee_id, u.full_name, u.department, u.company, u.avatar_url,
                    rd.last_read_at
             FROM support_threads t
             JOIN users u ON u.id = t.user_id
             LEFT JOIN support_reads rd ON rd.thread_id = t.id AND rd.user_id = ?
             WHERE t.user_id = ?`,
            [auth.id, auth.id],
          )

      const threads = await Promise.all(
        rows.map(async (row) => {
          const lastMessage = await database.get<{
            id: string
            content: string
            image_url: string | null
            sender_is_admin: number | boolean
            created_at: string
            sender_name: string
          }>(
            `SELECT m.id, m.content, m.image_url, m.sender_is_admin, m.created_at, u.full_name AS sender_name
             FROM support_messages m
             JOIN users u ON u.id = m.sender_user_id
             WHERE m.thread_id = ?
             ORDER BY m.created_at DESC
             LIMIT 1`,
            [row.id],
          )

          const unreadRow = await database.get<{ count: number }>(
            row.last_read_at
              ? `SELECT COUNT(*) AS count FROM support_messages
                 WHERE thread_id = ? AND sender_user_id <> ? AND created_at > ?`
              : `SELECT COUNT(*) AS count FROM support_messages
                 WHERE thread_id = ? AND sender_user_id <> ?`,
            row.last_read_at ? [row.id, auth.id, row.last_read_at] : [row.id, auth.id],
          )

          return {
            id: row.id,
            userId: row.user_id,
            employeeId: row.employee_id,
            employeeName: row.full_name,
            department: row.department,
            company: row.company,
            avatarUrl: row.avatar_url,
            status: row.status as 'OPEN' | 'RESOLVED',
            unreadCount: Number(unreadRow?.count ?? 0),
            createdAt: row.created_at,
            updatedAt: row.updated_at,
            lastMessage: lastMessage
              ? {
                  id: lastMessage.id,
                  senderName: truthy(lastMessage.sender_is_admin)
                    ? `Quản trị viên (${lastMessage.sender_name})`
                    : lastMessage.sender_name,
                  content: lastMessage.content || (lastMessage.image_url ? '[Hình ảnh]' : ''),
                  hasImage: Boolean(lastMessage.image_url),
                  createdAt: lastMessage.created_at,
                }
              : null,
          }
        }),
      )

      const totalUnread = threads.reduce((sum, item) => sum + item.unreadCount, 0)
      response.json({ data: threads, meta: { totalUnread, isAdminView: isAdminHr } })
    }),
  )

  app.get(
    '/api/support/threads/:threadId/messages',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const isAdminHr = auth.roles.includes('ADMIN') || auth.roles.includes('HR')
      const threadId = String(request.params.threadId)

      let thread = await database.get<{
        id: string
        user_id: string
        status: string
        employee_id: string
        full_name: string
        department: string
        company: string
        avatar_url: string | null
      }>(
        `SELECT t.id, t.user_id, t.status, u.employee_id, u.full_name, u.department, u.company, u.avatar_url
         FROM support_threads t
         JOIN users u ON u.id = t.user_id
         WHERE t.id = ?`,
        [threadId],
      )

      if (!thread && threadId === `support-${auth.id}`) {
        await ensureSupportThreadForUser(database, auth.id)
        thread = await database.get(
          `SELECT t.id, t.user_id, t.status, u.employee_id, u.full_name, u.department, u.company, u.avatar_url
           FROM support_threads t
           JOIN users u ON u.id = t.user_id
           WHERE t.id = ?`,
          [threadId],
        )
      }

      if (!thread) throw new SupportChatError(404, 'Không tìm thấy kênh hỗ trợ.', 'THREAD_NOT_FOUND')
      if (!isAdminHr && thread.user_id !== auth.id) {
        throw new SupportChatError(403, 'Bạn không có quyền xem cuộc hội thoại hỗ trợ này.', 'FORBIDDEN')
      }

      const rows = await database.all<{
        id: string
        thread_id: string
        sender_user_id: string
        sender_is_admin: number | boolean
        sender_name: string
        sender_department: string
        sender_avatar_url: string | null
        content: string
        image_url: string | null
        created_at: string
      }>(
        `SELECT m.id, m.thread_id, m.sender_user_id, m.sender_is_admin,
                u.full_name AS sender_name, u.department AS sender_department, u.avatar_url AS sender_avatar_url,
                m.content, m.image_url, m.created_at
         FROM support_messages m
         JOIN users u ON u.id = m.sender_user_id
         WHERE m.thread_id = ?
         ORDER BY m.created_at DESC
         LIMIT 120`,
        [threadId],
      )

      await database.run(
        `INSERT INTO support_reads (thread_id, user_id, last_read_at)
         VALUES (?, ?, ?)
         ON CONFLICT(thread_id, user_id) DO UPDATE SET last_read_at = excluded.last_read_at`,
        [threadId, auth.id, nowIso()],
      )

      response.json({
        data: {
          thread: {
            id: thread.id,
            userId: thread.user_id,
            employeeId: thread.employee_id,
            employeeName: thread.full_name,
            department: thread.department,
            company: thread.company,
            avatarUrl: thread.avatar_url,
            status: thread.status as 'OPEN' | 'RESOLVED',
            canManage: isAdminHr,
          },
          messages: rows.reverse().map((row) => ({
            id: row.id,
            threadId: row.thread_id,
            senderUserId: row.sender_user_id,
            senderIsAdmin: truthy(row.sender_is_admin),
            senderName: row.sender_name,
            senderDepartment: row.sender_department,
            senderAvatarUrl: row.sender_avatar_url,
            content: row.content,
            imageUrl: row.image_url,
            createdAt: row.created_at,
            isMine: row.sender_user_id === auth.id,
          })),
        },
      })
    }),
  )

  app.post(
    '/api/support/threads/:threadId/messages',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const isAdminHr = auth.roles.includes('ADMIN') || auth.roles.includes('HR')
      const threadId = String(request.params.threadId)

      let thread = await database.get<{ id: string; user_id: string }>(
        'SELECT id, user_id FROM support_threads WHERE id=?',
        [threadId],
      )
      if (!thread && threadId === `support-${auth.id}`) {
        await ensureSupportThreadForUser(database, auth.id)
        thread = await database.get('SELECT id, user_id FROM support_threads WHERE id=?', [threadId])
      }
      if (!thread) throw new SupportChatError(404, 'Không tìm thấy kênh hỗ trợ.', 'THREAD_NOT_FOUND')
      if (!isAdminHr && thread.user_id !== auth.id) {
        throw new SupportChatError(403, 'Bạn không có quyền gửi tin nhắn trong kênh hỗ trợ này.', 'FORBIDDEN')
      }

      const parsed = sendSupportMessageInput.safeParse(request.body)
      if (!parsed.success) {
        throw new SupportChatError(
          400,
          parsed.error.issues[0]?.message ?? 'Nội dung không hợp lệ.',
          'VALIDATION_ERROR',
        )
      }

      const id = `smsg-${randomUUID()}`
      const now = nowIso()
      const senderIsAdmin = isAdminHr && thread.user_id !== auth.id ? 1 : 0

      await database.transaction(async (transaction) => {
        await transaction.run(
          `INSERT INTO support_messages (id, thread_id, sender_user_id, sender_is_admin, content, image_url, created_at)
           VALUES (?, ?, ?, ?, ?, ?, ?)`,
          [id, threadId, auth.id, senderIsAdmin, parsed.data.content, parsed.data.imageUrl ?? null, now],
        )
        await transaction.run(
          `UPDATE support_threads
           SET updated_at = ?, status = CASE WHEN ?=0 THEN 'OPEN' ELSE status END
           WHERE id = ?`,
          [now, senderIsAdmin, threadId],
        )
        await transaction.run(
          `INSERT INTO support_reads (thread_id, user_id, last_read_at)
           VALUES (?, ?, ?)
           ON CONFLICT(thread_id, user_id) DO UPDATE SET last_read_at = excluded.last_read_at`,
          [threadId, auth.id, now],
        )
      })

      const sender = await database.get<{
        full_name: string
        department: string
        avatar_url: string | null
      }>('SELECT full_name, department, avatar_url FROM users WHERE id=?', [auth.id])

      // Gửi thông báo cho Admin khi nhân viên nhắn hỗ trợ, hoặc cho nhân viên khi Admin trả lời
      if (senderIsAdmin === 0) {
        const admins = await database.all<{ id: string }>(
          "SELECT id FROM users WHERE roles LIKE '%ADMIN%' AND id <> ?",
          [auth.id],
        )
        for (const admin of admins) {
          await database.run(
            `INSERT INTO notifications (id,user_id,category,title,description,href,action_label,is_read,created_at)
             VALUES (?,?,?,?,?,?,?,0,?)`,
            [
              `notif-${randomUUID()}`,
              admin.id,
              'SYSTEM',
              `Yêu cầu hỗ trợ từ ${sender?.full_name ?? auth.employeeId}`,
              parsed.data.content.slice(0, 140) || 'Đã gửi kèm hình ảnh cần hỗ trợ.',
              `/chat?support=${threadId}`,
              'Trả lời ngay',
              now,
            ],
          )
        }
      } else {
        await database.run(
          `INSERT INTO notifications (id,user_id,category,title,description,href,action_label,is_read,created_at)
           VALUES (?,?,?,?,?,?,?,0,?)`,
          [
            `notif-${randomUUID()}`,
            thread.user_id,
            'SYSTEM',
            'Quản trị viên đã phản hồi yêu cầu hỗ trợ',
            parsed.data.content.slice(0, 140) || 'Quản trị viên đã gửi phản hồi kèm hình ảnh.',
            `/chat?support=${threadId}`,
            'Xem phản hồi',
            now,
          ],
        )
      }

      response.status(201).json({
        data: {
          id,
          threadId,
          senderUserId: auth.id,
          senderIsAdmin: Boolean(senderIsAdmin),
          senderName: sender?.full_name ?? auth.employeeId,
          senderDepartment: sender?.department ?? '',
          senderAvatarUrl: sender?.avatar_url ?? null,
          content: parsed.data.content,
          imageUrl: parsed.data.imageUrl ?? null,
          createdAt: now,
          isMine: true,
        },
      })
    }),
  )

  app.patch(
    '/api/support/threads/:threadId/status',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const isAdminHr = auth.roles.includes('ADMIN') || auth.roles.includes('HR')
      if (!isAdminHr) {
        throw new SupportChatError(403, 'Chỉ Quản trị viên mới có thể cập nhật trạng thái hỗ trợ.', 'FORBIDDEN')
      }
      const threadId = String(request.params.threadId)
      const parsed = z.object({ status: z.enum(['OPEN', 'RESOLVED']) }).safeParse(request.body)
      if (!parsed.success) {
        throw new SupportChatError(400, 'Trạng thái không hợp lệ.', 'VALIDATION_ERROR')
      }
      await database.run('UPDATE support_threads SET status=?, updated_at=? WHERE id=?', [
        parsed.data.status,
        nowIso(),
        threadId,
      ])
      response.json({ data: { id: threadId, status: parsed.data.status } })
    }),
  )
}
