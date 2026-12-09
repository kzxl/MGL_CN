import { randomUUID } from 'node:crypto'
import type { Express, NextFunction, Request, Response } from 'express'
import { z } from 'zod'

import { getAuth, requireAuth } from './auth.js'
import type { AppDatabase } from './data-store.js'

class ClubChatError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code = 'CLUB_CHAT_ERROR',
  ) {
    super(message)
    this.name = 'ClubChatError'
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
      if (error instanceof ClubChatError) {
        response.status(error.status).json({ error: error.code, message: error.message })
        return
      }
      next(error)
    }
  }
}

type ClubAccess = {
  club: {
    id: string
    name: string
    category: string
    leader_user_id: string | null
    logo_url: string | null
    image_url: string | null
    member_count: number
  }
  isMember: boolean
  canManage: boolean
  myClubRole: 'LEADER' | 'DEPUTY' | 'MEMBER' | null
}

async function getClubAccess(
  database: AppDatabase,
  auth: ReturnType<typeof getAuth>,
  clubId: string,
): Promise<ClubAccess> {
  const club = await database.get<ClubAccess['club']>(
    `SELECT c.id, c.name, c.category, c.leader_user_id, c.logo_url, c.image_url,
            (SELECT COUNT(*) FROM club_memberships cm WHERE cm.club_id = c.id) AS member_count
     FROM clubs c WHERE c.id=? AND c.status='ACTIVE'`,
    [clubId],
  )
  if (!club) throw new ClubChatError(404, 'Không tìm thấy câu lạc bộ.', 'CLUB_NOT_FOUND')

  const membership = await database.get<{ club_role: string }>(
    'SELECT club_role FROM club_memberships WHERE club_id=? AND user_id=?',
    [clubId, auth.id],
  )
  const mhcAssigned = await database.get<{ found: number }>(
    `SELECT 1 AS found
     FROM mhc_club_assignments a
     JOIN mhc_members mm ON mm.id = a.member_id AND mm.status = 'ACTIVE'
     WHERE a.club_id = ? AND mm.user_id = ? AND a.ended_at IS NULL
     LIMIT 1`,
    [clubId, auth.id],
  )

  const isAdminHr = auth.roles.includes('ADMIN') || auth.roles.includes('HR')
  const isLeader = club.leader_user_id === auth.id
  const isDeputy = membership?.club_role === 'DEPUTY'
  const isMember = Boolean(membership) || Boolean(mhcAssigned) || isLeader || isAdminHr
  const canManage = isLeader || isDeputy || isAdminHr
  const myClubRole: ClubAccess['myClubRole'] = isLeader
    ? 'LEADER'
    : isDeputy
      ? 'DEPUTY'
      : membership || mhcAssigned
        ? 'MEMBER'
        : null

  return { club, isMember, canManage, myClubRole }
}

export async function ensureDefaultClubRoom(database: AppDatabase, clubId: string) {
  const existing = await database.get<{ id: string }>(
    'SELECT id FROM club_chat_rooms WHERE club_id=? AND is_default=1 LIMIT 1',
    [clubId],
  )
  if (existing) return existing.id
  const id = `room-${clubId}-general`
  await database.run(
    `INSERT OR IGNORE INTO club_chat_rooms (id, club_id, name, description, is_default, created_by, created_at)
     VALUES (?, ?, ?, ?, 1, NULL, ?)`,
    [id, clubId, 'Thảo luận chung', 'Nhóm chat chính thức của toàn thể thành viên CLB.', nowIso()],
  )
  return id
}

const createRoomInput = z.object({
  name: z.string().trim().min(2, 'Tên nhóm tối thiểu 2 ký tự.').max(80, 'Tên nhóm tối đa 80 ký tự.'),
  description: z.string().trim().max(240).optional(),
})

const sendMessageInput = z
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
    message: 'Vui lòng nhập nội dung tin nhắn hoặc chọn hình ảnh.',
  })

export function registerClubChatRoutes(app: Express, database: AppDatabase) {
  app.get(
    '/api/chat/rooms',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const isAdminHr = auth.roles.includes('ADMIN') || auth.roles.includes('HR')
      const requestedClubId =
        typeof request.query.clubId === 'string' && request.query.clubId.trim()
          ? request.query.clubId.trim()
          : null

      const clubs = isAdminHr
        ? await database.all<ClubAccess['club']>(
            `SELECT c.id, c.name, c.category, c.leader_user_id, c.logo_url, c.image_url,
                    (SELECT COUNT(*) FROM club_memberships cm WHERE cm.club_id = c.id) AS member_count
             FROM clubs c
             WHERE c.status='ACTIVE' ${requestedClubId ? 'AND c.id=?' : ''}
             ORDER BY c.name ASC`,
            requestedClubId ? [requestedClubId] : [],
          )
        : await database.all<ClubAccess['club']>(
            `SELECT DISTINCT c.id, c.name, c.category, c.leader_user_id, c.logo_url, c.image_url,
                    (SELECT COUNT(*) FROM club_memberships cm WHERE cm.club_id = c.id) AS member_count
             FROM clubs c
             LEFT JOIN club_memberships m ON m.club_id = c.id AND m.user_id = ?
             LEFT JOIN mhc_club_assignments a ON a.club_id = c.id AND a.ended_at IS NULL
             LEFT JOIN mhc_members mm ON mm.id = a.member_id AND mm.status = 'ACTIVE' AND mm.user_id = ?
             WHERE c.status='ACTIVE'
               AND (c.leader_user_id = ? OR m.user_id IS NOT NULL OR mm.user_id IS NOT NULL)
               ${requestedClubId ? 'AND c.id=?' : ''}
             ORDER BY c.name ASC`,
            requestedClubId
              ? [auth.id, auth.id, auth.id, requestedClubId]
              : [auth.id, auth.id, auth.id],
          )

      for (const club of clubs) {
        await ensureDefaultClubRoom(database, club.id)
      }

      const clubIds = clubs.map((c) => c.id)
      if (clubIds.length === 0) {
        response.json({ data: [], meta: { totalUnread: 0 } })
        return
      }

      const placeholders = clubIds.map(() => '?').join(',')
      const memberships = await database.all<{ club_id: string; club_role: string }>(
        `SELECT club_id, club_role FROM club_memberships WHERE user_id=? AND club_id IN (${placeholders})`,
        [auth.id, ...clubIds],
      )
      const roleByClub = new Map(memberships.map((m) => [m.club_id, m.club_role]))
      const clubMap = new Map(clubs.map((c) => [c.id, c]))

      const rooms = await database.all<{
        id: string
        club_id: string
        name: string
        description: string | null
        is_default: number | boolean
        created_at: string
        last_read_at: string | null
      }>(
        `SELECT r.id, r.club_id, r.name, r.description, r.is_default, r.created_at, rd.last_read_at
         FROM club_chat_rooms r
         LEFT JOIN club_chat_reads rd ON rd.room_id = r.id AND rd.user_id = ?
         WHERE r.club_id IN (${placeholders})
         ORDER BY r.is_default DESC, r.created_at ASC`,
        [auth.id, ...clubIds],
      )

      const enriched = await Promise.all(
        rooms.map(async (room) => {
          const club = clubMap.get(room.club_id)!
          const lastMessage = await database.get<{
            id: string
            content: string
            image_url: string | null
            deleted_at: string | null
            created_at: string
            sender_name: string
          }>(
            `SELECT m.id, m.content, m.image_url, m.deleted_at, m.created_at, u.full_name AS sender_name
             FROM club_chat_messages m
             JOIN users u ON u.id = m.sender_user_id
             WHERE m.room_id = ?
             ORDER BY m.created_at DESC
             LIMIT 1`,
            [room.id],
          )

          const unreadRow = await database.get<{ count: number }>(
            room.last_read_at
              ? `SELECT COUNT(*) AS count FROM club_chat_messages
                 WHERE room_id = ? AND deleted_at IS NULL AND sender_user_id <> ? AND created_at > ?`
              : `SELECT COUNT(*) AS count FROM club_chat_messages
                 WHERE room_id = ? AND deleted_at IS NULL AND sender_user_id <> ?`,
            room.last_read_at ? [room.id, auth.id, room.last_read_at] : [room.id, auth.id],
          )

          const isLeader = club.leader_user_id === auth.id
          const isDeputy = roleByClub.get(club.id) === 'DEPUTY'
          const canManage = isLeader || isDeputy || isAdminHr
          const myClubRole = isLeader
            ? 'LEADER'
            : isDeputy
              ? 'DEPUTY'
              : roleByClub.has(club.id)
                ? 'MEMBER'
                : null

          return {
            id: room.id,
            clubId: club.id,
            clubName: club.name,
            clubCategory: club.category,
            clubLogoUrl: club.logo_url ?? null,
            clubImageUrl: club.image_url ?? null,
            memberCount: Number(club.member_count),
            name: room.name,
            description: room.description,
            isDefault: truthy(room.is_default),
            canManage,
            myClubRole,
            unreadCount: Number(unreadRow?.count ?? 0),
            createdAt: room.created_at,
            lastMessage: lastMessage
              ? {
                  id: lastMessage.id,
                  senderName: lastMessage.sender_name,
                  content: lastMessage.deleted_at
                    ? 'Tin nhắn đã được thu hồi'
                    : lastMessage.content || (lastMessage.image_url ? '[Hình ảnh]' : ''),
                  hasImage: Boolean(lastMessage.image_url && !lastMessage.deleted_at),
                  createdAt: lastMessage.created_at,
                }
              : null,
          }
        }),
      )

      enriched.sort((a, b) => {
        const aTime = a.lastMessage?.createdAt ?? a.createdAt
        const bTime = b.lastMessage?.createdAt ?? b.createdAt
        return bTime.localeCompare(aTime) || a.clubName.localeCompare(b.clubName)
      })

      const totalUnread = enriched.reduce((sum, item) => sum + item.unreadCount, 0)
      response.json({ data: enriched, meta: { totalUnread } })
    }),
  )

  app.post(
    '/api/chat/clubs/:clubId/rooms',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const clubId = String(request.params.clubId)
      const access = await getClubAccess(database, auth, clubId)
      if (!access.canManage) {
        throw new ClubChatError(
          403,
          'Chỉ Ban chủ nhiệm CLB (Trưởng/Phó CLB) hoặc Quản trị viên mới có thể tạo thêm nhóm chat.',
          'FORBIDDEN',
        )
      }
      const parsed = createRoomInput.safeParse(request.body)
      if (!parsed.success) {
        throw new ClubChatError(
          400,
          parsed.error.issues[0]?.message ?? 'Thông tin nhóm chat không hợp lệ.',
          'VALIDATION_ERROR',
        )
      }

      const id = `room-${randomUUID()}`
      const now = nowIso()
      await database.run(
        `INSERT INTO club_chat_rooms (id, club_id, name, description, is_default, created_by, created_at)
         VALUES (?, ?, ?, ?, 0, ?, ?)`,
        [id, clubId, parsed.data.name, parsed.data.description?.trim() || null, auth.id, now],
      )

      response.status(201).json({
        data: {
          id,
          clubId,
          clubName: access.club.name,
          name: parsed.data.name,
          description: parsed.data.description?.trim() || null,
          isDefault: false,
          canManage: true,
          myClubRole: access.myClubRole,
          unreadCount: 0,
          createdAt: now,
          lastMessage: null,
        },
      })
    }),
  )

  app.delete(
    '/api/chat/rooms/:roomId',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const roomId = String(request.params.roomId)
      const room = await database.get<{ id: string; club_id: string; is_default: number | boolean }>(
        'SELECT id, club_id, is_default FROM club_chat_rooms WHERE id=?',
        [roomId],
      )
      if (!room) throw new ClubChatError(404, 'Không tìm thấy nhóm chat.', 'ROOM_NOT_FOUND')
      if (truthy(room.is_default)) {
        throw new ClubChatError(
          400,
          'Không thể xóa nhóm chat chính thức mặc định của CLB.',
          'CANNOT_DELETE_DEFAULT_ROOM',
        )
      }
      const access = await getClubAccess(database, auth, room.club_id)
      if (!access.canManage) {
        throw new ClubChatError(403, 'Bạn không có quyền xóa nhóm chat này.', 'FORBIDDEN')
      }
      await database.transaction(async (transaction) => {
        await transaction.run('DELETE FROM club_chat_reads WHERE room_id=?', [roomId])
        await transaction.run('DELETE FROM club_chat_messages WHERE room_id=?', [roomId])
        await transaction.run('DELETE FROM club_chat_rooms WHERE id=?', [roomId])
      })
      response.status(204).send()
    }),
  )

  app.get(
    '/api/chat/rooms/:roomId/messages',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const roomId = String(request.params.roomId)
      const room = await database.get<{
        id: string
        club_id: string
        name: string
        description: string | null
        is_default: number | boolean
      }>('SELECT id, club_id, name, description, is_default FROM club_chat_rooms WHERE id=?', [
        roomId,
      ])
      if (!room) throw new ClubChatError(404, 'Không tìm thấy nhóm chat.', 'ROOM_NOT_FOUND')

      const access = await getClubAccess(database, auth, room.club_id)
      if (!access.isMember) {
        throw new ClubChatError(
          403,
          'Bạn cần là thành viên chính thức của CLB mới có thể xem nhóm chat này.',
          'NOT_CLUB_MEMBER',
        )
      }

      const rows = await database.all<{
        id: string
        room_id: string
        club_id: string
        sender_user_id: string
        sender_name: string
        sender_employee_id: string
        sender_department: string
        sender_avatar_url: string | null
        sender_club_role: string | null
        content: string
        image_url: string | null
        is_pinned: number | boolean
        deleted_at: string | null
        created_at: string
      }>(
        `SELECT m.id, m.room_id, m.club_id, m.sender_user_id,
                u.full_name AS sender_name, u.employee_id AS sender_employee_id,
                u.department AS sender_department, u.avatar_url AS sender_avatar_url,
                CASE
                  WHEN c.leader_user_id = m.sender_user_id THEN 'LEADER'
                  WHEN cm.club_role = 'DEPUTY' THEN 'DEPUTY'
                  ELSE 'MEMBER'
                END AS sender_club_role,
                m.content, m.image_url, m.is_pinned, m.deleted_at, m.created_at
         FROM club_chat_messages m
         JOIN users u ON u.id = m.sender_user_id
         JOIN clubs c ON c.id = m.club_id
         LEFT JOIN club_memberships cm ON cm.club_id = m.club_id AND cm.user_id = m.sender_user_id
         WHERE m.room_id = ?
         ORDER BY m.created_at DESC
         LIMIT 120`,
        [roomId],
      )

      const now = nowIso()
      await database.run(
        `INSERT INTO club_chat_reads (room_id, user_id, last_read_at)
         VALUES (?, ?, ?)
         ON CONFLICT(room_id, user_id) DO UPDATE SET last_read_at = excluded.last_read_at`,
        [roomId, auth.id, now],
      )

      const messages = rows.reverse().map((row) => ({
        id: row.id,
        roomId: row.room_id,
        clubId: row.club_id,
        senderUserId: row.sender_user_id,
        senderName: row.sender_name,
        senderEmployeeId: row.sender_employee_id,
        senderDepartment: row.sender_department,
        senderAvatarUrl: row.sender_avatar_url,
        senderClubRole: (row.sender_club_role === 'LEADER'
          ? 'LEADER'
          : row.sender_club_role === 'DEPUTY'
            ? 'DEPUTY'
            : 'MEMBER') as 'LEADER' | 'DEPUTY' | 'MEMBER',
        content: row.deleted_at ? '' : row.content,
        imageUrl: row.deleted_at ? null : row.image_url,
        isPinned: truthy(row.is_pinned) && !row.deleted_at,
        deletedAt: row.deleted_at,
        createdAt: row.created_at,
        isMine: row.sender_user_id === auth.id,
      }))

      response.json({
        data: {
          room: {
            id: room.id,
            clubId: access.club.id,
            clubName: access.club.name,
            clubLogoUrl: access.club.logo_url ?? null,
            memberCount: Number(access.club.member_count),
            name: room.name,
            description: room.description,
            isDefault: truthy(room.is_default),
            canManage: access.canManage,
            myClubRole: access.myClubRole,
          },
          messages,
        },
      })
    }),
  )

  app.post(
    '/api/chat/rooms/:roomId/messages',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const roomId = String(request.params.roomId)
      const room = await database.get<{ id: string; club_id: string }>(
        'SELECT id, club_id FROM club_chat_rooms WHERE id=?',
        [roomId],
      )
      if (!room) throw new ClubChatError(404, 'Không tìm thấy nhóm chat.', 'ROOM_NOT_FOUND')

      const access = await getClubAccess(database, auth, room.club_id)
      if (!access.isMember) {
        throw new ClubChatError(
          403,
          'Bạn cần là thành viên chính thức của CLB mới có thể nhắn tin.',
          'NOT_CLUB_MEMBER',
        )
      }

      const parsed = sendMessageInput.safeParse(request.body)
      if (!parsed.success) {
        throw new ClubChatError(
          400,
          parsed.error.issues[0]?.message ?? 'Nội dung tin nhắn không hợp lệ.',
          'VALIDATION_ERROR',
        )
      }

      const id = `msg-${randomUUID()}`
      const now = nowIso()
      await database.transaction(async (transaction) => {
        await transaction.run(
          `INSERT INTO club_chat_messages (id, room_id, club_id, sender_user_id, content, image_url, is_pinned, created_at)
           VALUES (?, ?, ?, ?, ?, ?, 0, ?)`,
          [id, roomId, room.club_id, auth.id, parsed.data.content, parsed.data.imageUrl ?? null, now],
        )
        await transaction.run(
          `INSERT INTO club_chat_reads (room_id, user_id, last_read_at)
           VALUES (?, ?, ?)
           ON CONFLICT(room_id, user_id) DO UPDATE SET last_read_at = excluded.last_read_at`,
          [roomId, auth.id, now],
        )
      })

      const sender = await database.get<{
        full_name: string
        employee_id: string
        department: string
        avatar_url: string | null
      }>('SELECT full_name, employee_id, department, avatar_url FROM users WHERE id=?', [auth.id])

      response.status(201).json({
        data: {
          id,
          roomId,
          clubId: room.club_id,
          senderUserId: auth.id,
          senderName: sender?.full_name ?? auth.employeeId,
          senderEmployeeId: sender?.employee_id ?? auth.employeeId,
          senderDepartment: sender?.department ?? '',
          senderAvatarUrl: sender?.avatar_url ?? null,
          senderClubRole: access.myClubRole ?? 'MEMBER',
          content: parsed.data.content,
          imageUrl: parsed.data.imageUrl ?? null,
          isPinned: false,
          deletedAt: null,
          createdAt: now,
          isMine: true,
        },
      })
    }),
  )

  app.patch(
    '/api/chat/rooms/:roomId/messages/:messageId/pin',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const roomId = String(request.params.roomId)
      const messageId = String(request.params.messageId)
      const msg = await database.get<{
        id: string
        club_id: string
        is_pinned: number | boolean
        deleted_at: string | null
      }>('SELECT id, club_id, is_pinned, deleted_at FROM club_chat_messages WHERE id=? AND room_id=?', [
        messageId,
        roomId,
      ])
      if (!msg || msg.deleted_at) {
        throw new ClubChatError(404, 'Không tìm thấy tin nhắn.', 'MESSAGE_NOT_FOUND')
      }
      const access = await getClubAccess(database, auth, msg.club_id)
      if (!access.canManage) {
        throw new ClubChatError(
          403,
          'Chỉ Ban chủ nhiệm CLB (Trưởng/Phó CLB) mới có quyền ghim tin nhắn.',
          'FORBIDDEN',
        )
      }
      const nextPinned = truthy(msg.is_pinned) ? 0 : 1
      await database.run('UPDATE club_chat_messages SET is_pinned=? WHERE id=?', [
        nextPinned,
        messageId,
      ])
      response.json({ data: { id: messageId, isPinned: Boolean(nextPinned) } })
    }),
  )

  app.delete(
    '/api/chat/rooms/:roomId/messages/:messageId',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const roomId = String(request.params.roomId)
      const messageId = String(request.params.messageId)
      const msg = await database.get<{
        id: string
        club_id: string
        sender_user_id: string
      }>('SELECT id, club_id, sender_user_id FROM club_chat_messages WHERE id=? AND room_id=?', [
        messageId,
        roomId,
      ])
      if (!msg) throw new ClubChatError(404, 'Không tìm thấy tin nhắn.', 'MESSAGE_NOT_FOUND')
      const access = await getClubAccess(database, auth, msg.club_id)
      if (msg.sender_user_id !== auth.id && !access.canManage) {
        throw new ClubChatError(403, 'Bạn không có quyền thu hồi tin nhắn này.', 'FORBIDDEN')
      }
      await database.run(
        "UPDATE club_chat_messages SET content='', image_url=NULL, is_pinned=0, deleted_at=? WHERE id=?",
        [nowIso(), messageId],
      )
      response.status(204).send()
    }),
  )
}
