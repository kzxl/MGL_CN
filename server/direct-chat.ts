import { randomUUID } from 'node:crypto'
import type { Express, NextFunction, Request, Response } from 'express'
import { z } from 'zod'

import { getAuth, requireAuth } from './auth.js'
import type { AppDatabase } from './data-store.js'

class DirectChatError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code = 'DIRECT_CHAT_ERROR',
  ) {
    super(message)
    this.name = 'DirectChatError'
  }
}

function nowIso() {
  return new Date().toISOString()
}

function route(handler: (request: Request, response: Response) => Promise<unknown>) {
  return async (request: Request, response: Response, next: NextFunction) => {
    try {
      await handler(request, response)
    } catch (error) {
      if (error instanceof DirectChatError) {
        response.status(error.status).json({ error: error.code, message: error.message })
        return
      }
      next(error)
    }
  }
}

function orderedPair(id1: string, id2: string): [string, string] {
  return id1 < id2 ? [id1, id2] : [id2, id1]
}

function normalizeVi(text: string): string {
  return text
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/đ/g, 'd')
    .replace(/Đ/g, 'D')
    .toLowerCase()
    .trim()
}

const sendDirectMessageInput = z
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
    message: 'Vui lòng nhập nội dung hoặc đính kèm hình ảnh.',
  })

const startThreadInput = z.object({
  targetUserId: z.string().trim().min(1),
})

export function registerDirectChatRoutes(app: Express, database: AppDatabase) {
  // Tìm đồng nghiệp để bắt đầu chat riêng 1-1 (hỗ trợ tìm không dấu & ưu tiên thành viên cùng CLB)
  app.get(
    '/api/chat/direct/users',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const q = typeof request.query.q === 'string' ? request.query.q.trim() : ''
      const qNorm = normalizeVi(q)

      const sharedClubRows = await database.all<{ user_id: string; club_name: string }>(
        `SELECT m2.user_id, c.name AS club_name
           FROM club_memberships m1
           JOIN club_memberships m2 ON m2.club_id = m1.club_id AND m2.user_id <> ?
           JOIN clubs c ON c.id = m1.club_id AND c.status = 'ACTIVE'
          WHERE m1.user_id = ?`,
        [auth.id, auth.id],
      )
      const sharedClubsByUser = new Map<string, string[]>()
      for (const row of sharedClubRows) {
        const list = sharedClubsByUser.get(row.user_id) ?? []
        if (!list.includes(row.club_name)) list.push(row.club_name)
        sharedClubsByUser.set(row.user_id, list)
      }

      const rows = await database.all<{
        id: string
        employee_id: string
        full_name: string
        department: string
        company: string
        avatar_url: string | null
      }>(
        `SELECT id, employee_id, full_name, department, company, avatar_url
           FROM users
          WHERE id <> ?
          ORDER BY full_name ASC`,
        [auth.id],
      )

      const filtered = rows
        .map((u) => {
          const sharedClubs = sharedClubsByUser.get(u.id) ?? []
          return {
            id: u.id,
            employeeId: u.employee_id,
            fullName: u.full_name,
            department: u.department,
            company: u.company,
            avatarUrl: u.avatar_url,
            sharedClubName: sharedClubs[0] ?? null,
            _search: normalizeVi(
              `${u.full_name} ${u.employee_id} ${u.department} ${u.company} ${sharedClubs.join(' ')}`,
            ),
          }
        })
        .filter((u) => !qNorm || u._search.includes(qNorm))
        .sort((a, b) => {
          if (a.sharedClubName && !b.sharedClubName) return -1
          if (!a.sharedClubName && b.sharedClubName) return 1
          return a.fullName.localeCompare(b.fullName, 'vi')
        })
        .slice(0, 30)
        .map(({ _search: _unused, ...rest }) => rest)

      response.json({ data: filtered })
    }),
  )

  // Danh sách các cuộc trò chuyện riêng 1-1 của nhân viên hiện tại
  app.get(
    '/api/chat/direct/threads',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const rows = await database.all<{
        id: string
        user_a_id: string
        user_b_id: string
        created_at: string
        updated_at: string
        partner_id: string
        partner_employee_id: string
        partner_name: string
        partner_department: string
        partner_company: string
        partner_avatar_url: string | null
        last_read_at: string | null
      }>(
        `SELECT t.id, t.user_a_id, t.user_b_id, t.created_at, t.updated_at,
                u.id AS partner_id, u.employee_id AS partner_employee_id,
                u.full_name AS partner_name, u.department AS partner_department,
                u.company AS partner_company, u.avatar_url AS partner_avatar_url,
                rd.last_read_at
           FROM direct_threads t
           JOIN users u ON u.id = CASE WHEN t.user_a_id = ? THEN t.user_b_id ELSE t.user_a_id END
           LEFT JOIN direct_reads rd ON rd.thread_id = t.id AND rd.user_id = ?
          WHERE t.user_a_id = ? OR t.user_b_id = ?
          ORDER BY t.updated_at DESC`,
        [auth.id, auth.id, auth.id, auth.id],
      )

      let totalUnread = 0
      const threads = []
      for (const row of rows) {
        const lastMsg = await database.get<{
          id: string
          content: string
          image_url: string | null
          created_at: string
          sender_name: string
        }>(
          `SELECT m.id, m.content, m.image_url, m.created_at, u.full_name AS sender_name
             FROM direct_messages m
             JOIN users u ON u.id = m.sender_user_id
            WHERE m.thread_id = ?
            ORDER BY m.created_at DESC
            LIMIT 1`,
          [row.id],
        )

        const unreadRow = await database.get<{ cnt: number }>(
          row.last_read_at
            ? `SELECT COUNT(*) AS cnt FROM direct_messages
                WHERE thread_id = ? AND sender_user_id <> ? AND created_at > ?`
            : `SELECT COUNT(*) AS cnt FROM direct_messages
                WHERE thread_id = ? AND sender_user_id <> ?`,
          row.last_read_at ? [row.id, auth.id, row.last_read_at] : [row.id, auth.id],
        )
        const unreadCount = Number(unreadRow?.cnt ?? 0)
        totalUnread += unreadCount

        threads.push({
          id: row.id,
          partnerId: row.partner_id,
          partnerEmployeeId: row.partner_employee_id,
          partnerName: row.partner_name,
          partnerDepartment: row.partner_department,
          partnerCompany: row.partner_company,
          partnerAvatarUrl: row.partner_avatar_url,
          unreadCount,
          createdAt: row.created_at,
          updatedAt: row.updated_at,
          lastMessage: lastMsg
            ? {
                id: lastMsg.id,
                senderName: lastMsg.sender_name,
                content: lastMsg.content || (lastMsg.image_url ? '[Hình ảnh]' : ''),
                hasImage: Boolean(lastMsg.image_url),
                createdAt: lastMsg.created_at,
              }
            : null,
        })
      }

      response.json({ data: threads, meta: { totalUnread } })
    }),
  )

  // Mở hoặc tạo mới cuộc trò chuyện riêng với 1 đồng nghiệp
  app.post(
    '/api/chat/direct/threads',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const parsed = startThreadInput.safeParse(request.body)
      if (!parsed.success) {
        throw new DirectChatError(400, 'Vui lòng chọn đồng nghiệp để nhắn tin.', 'VALIDATION_ERROR')
      }
      const targetUserId = parsed.data.targetUserId
      if (targetUserId === auth.id) {
        throw new DirectChatError(400, 'Không thể tự tạo hội thoại với chính mình.', 'INVALID_TARGET')
      }
      const partner = await database.get<{
        id: string
        employee_id: string
        full_name: string
        department: string
        company: string
        avatar_url: string | null
      }>(
        'SELECT id, employee_id, full_name, department, company, avatar_url FROM users WHERE id=?',
        [targetUserId],
      )
      if (!partner) {
        throw new DirectChatError(404, 'Không tìm thấy nhân viên này.', 'USER_NOT_FOUND')
      }

      const [userA, userB] = orderedPair(auth.id, targetUserId)
      let thread = await database.get<{ id: string; created_at: string; updated_at: string }>(
        'SELECT id, created_at, updated_at FROM direct_threads WHERE user_a_id=? AND user_b_id=?',
        [userA, userB],
      )
      if (!thread) {
        const id = `dm-${randomUUID()}`
        const now = nowIso()
        await database.run(
          'INSERT INTO direct_threads (id, user_a_id, user_b_id, created_at, updated_at) VALUES (?,?,?,?,?)',
          [id, userA, userB, now, now],
        )
        thread = { id, created_at: now, updated_at: now }
      }

      response.status(201).json({
        data: {
          id: thread.id,
          partnerId: partner.id,
          partnerEmployeeId: partner.employee_id,
          partnerName: partner.full_name,
          partnerDepartment: partner.department,
          partnerCompany: partner.company,
          partnerAvatarUrl: partner.avatar_url,
          unreadCount: 0,
          createdAt: thread.created_at,
          updatedAt: thread.updated_at,
          lastMessage: null,
        },
      })
    }),
  )

  // Lấy tin nhắn trong hội thoại 1-1
  app.get(
    '/api/chat/direct/threads/:threadId/messages',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const threadId = String(request.params.threadId)
      const thread = await database.get<{
        id: string
        user_a_id: string
        user_b_id: string
      }>('SELECT id, user_a_id, user_b_id FROM direct_threads WHERE id=?', [threadId])
      if (!thread || (thread.user_a_id !== auth.id && thread.user_b_id !== auth.id)) {
        throw new DirectChatError(404, 'Không tìm thấy cuộc trò chuyện.', 'THREAD_NOT_FOUND')
      }

      const partnerId = thread.user_a_id === auth.id ? thread.user_b_id : thread.user_a_id
      const partner = await database.get<{
        id: string
        employee_id: string
        full_name: string
        department: string
        company: string
        avatar_url: string | null
      }>(
        'SELECT id, employee_id, full_name, department, company, avatar_url FROM users WHERE id=?',
        [partnerId],
      )

      const now = nowIso()
      await database.run(
        `INSERT INTO direct_reads (thread_id, user_id, last_read_at)
         VALUES (?, ?, ?)
         ON CONFLICT(thread_id, user_id) DO UPDATE SET last_read_at = excluded.last_read_at`,
        [threadId, auth.id, now],
      )

      const rows = await database.all<{
        id: string
        thread_id: string
        sender_user_id: string
        content: string
        image_url: string | null
        created_at: string
        sender_name: string
        sender_department: string
        sender_avatar_url: string | null
      }>(
        `SELECT m.id, m.thread_id, m.sender_user_id, m.content, m.image_url, m.created_at,
                u.full_name AS sender_name, u.department AS sender_department,
                u.avatar_url AS sender_avatar_url
           FROM direct_messages m
           JOIN users u ON u.id = m.sender_user_id
          WHERE m.thread_id = ?
          ORDER BY m.created_at DESC
          LIMIT 200`,
        [threadId],
      )
      rows.reverse()

      response.json({
        data: {
          thread: {
            id: thread.id,
            partnerId: partner?.id ?? partnerId,
            partnerEmployeeId: partner?.employee_id ?? '',
            partnerName: partner?.full_name ?? 'Đồng nghiệp',
            partnerDepartment: partner?.department ?? '',
            partnerCompany: partner?.company ?? '',
            partnerAvatarUrl: partner?.avatar_url ?? null,
          },
          messages: rows.map((row) => ({
            id: row.id,
            threadId: row.thread_id,
            senderUserId: row.sender_user_id,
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

  // Gửi tin nhắn 1-1
  app.post(
    '/api/chat/direct/threads/:threadId/messages',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const threadId = String(request.params.threadId)
      const thread = await database.get<{
        id: string
        user_a_id: string
        user_b_id: string
      }>('SELECT id, user_a_id, user_b_id FROM direct_threads WHERE id=?', [threadId])
      if (!thread || (thread.user_a_id !== auth.id && thread.user_b_id !== auth.id)) {
        throw new DirectChatError(404, 'Không tìm thấy cuộc trò chuyện.', 'THREAD_NOT_FOUND')
      }

      const parsed = sendDirectMessageInput.safeParse(request.body)
      if (!parsed.success) {
        throw new DirectChatError(
          400,
          parsed.error.issues[0]?.message ?? 'Nội dung tin nhắn không hợp lệ.',
          'VALIDATION_ERROR',
        )
      }

      const id = `dmsg-${randomUUID()}`
      const now = nowIso()
      await database.transaction(async (tx) => {
        await tx.run(
          `INSERT INTO direct_messages (id, thread_id, sender_user_id, content, image_url, created_at)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [id, threadId, auth.id, parsed.data.content, parsed.data.imageUrl ?? null, now],
        )
        await tx.run('UPDATE direct_threads SET updated_at=? WHERE id=?', [now, threadId])
        await tx.run(
          `INSERT INTO direct_reads (thread_id, user_id, last_read_at)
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

      response.status(201).json({
        data: {
          id,
          threadId,
          senderUserId: auth.id,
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
}
