import { randomBytes, randomUUID } from 'node:crypto'
import type { Express, NextFunction, Request, Response } from 'express'
import { z } from 'zod'

import { getAuth, requireAuth, requireRole } from './auth.js'
import type { AppDatabase } from './data-store.js'
import {
  recordClubJoinPoints,
  recordClubSessionAttendancePoints,
  recordClubVisibilityChange,
  syncUserBadges,
} from './gamification.js'
import { canViewMhcSensitive, maskMhcReason } from './mhc-privacy.js'
import { notifyUsers } from './notifications-helper.js'

const ATTENDANCE_STATUSES = ['PRESENT', 'ABSENT', 'EXCUSED'] as const
const SESSION_STATUSES = ['SCHEDULED', 'COMPLETED', 'CANCELLED'] as const

type AttendanceStatus = (typeof ATTENDANCE_STATUSES)[number]

type ClubRow = {
  id: string
  name: string
  category: string
  description: string
  leader_name: string
  leader_user_id: string | null
  member_count: number
  status: string
  mhc_eligible: number | boolean
  image_url?: string | null
  logo_url?: string | null
  visibility?: string | null
  invite_code?: string | null
  my_role?: string
  pending_request_count?: number
}

type SessionRow = {
  id: string
  club_id: string
  title: string
  starts_at: string
  ends_at: string
  location: string
  topic: string | null
  coach: string | null
  mhc_required: number | boolean
  status: string
}

type AttendanceRow = {
  id: string
  session_id: string
  user_id: string
  status: AttendanceStatus
  reason: string | null
  recorded_at: string
  recorded_by: string | null
  source: string
}

type ClubMemberRow = {
  id: string
  employee_id: string
  full_name: string
  department: string
  company: string
  source: string
  club_role: string
}

class ClubLeaderError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code = 'CLUB_LEADER_ERROR',
  ) {
    super(message)
    this.name = 'ClubLeaderError'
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
      if (error instanceof ClubLeaderError) {
        response.status(error.status).json({ error: error.code, message: error.message })
        return
      }
      next(error)
    }
  }
}

function parseDate(value: unknown): number | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined
  const timestamp = new Date(value).getTime()
  return Number.isNaN(timestamp) ? undefined : timestamp
}

function inRange(value: string, from?: number, to?: number) {
  const timestamp = new Date(value).getTime()
  if (Number.isNaN(timestamp)) return false
  if (from !== undefined && timestamp < from) return false
  if (to !== undefined && timestamp > to) return false
  return true
}

function mapSession(row: SessionRow) {
  return {
    id: row.id,
    clubId: row.club_id,
    title: row.title,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    location: row.location,
    topic: row.topic,
    coach: row.coach,
    mhcRequired: truthy(row.mhc_required),
    status: row.status,
  }
}

function mapClub(row: ClubRow) {
  return {
    id: row.id,
    name: row.name,
    category: row.category,
    description: row.description,
    leaderName: row.leader_name,
    leaderUserId: row.leader_user_id,
    memberCount: Number(row.member_count),
    mhcEligible: truthy(row.mhc_eligible),
    imageUrl: row.image_url ?? null,
    logoUrl: row.logo_url ?? null,
    visibility: (row.visibility === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC') as 'PUBLIC' | 'PRIVATE',
    inviteCode: row.invite_code ?? null,
    myRole: (row.my_role === 'DEPUTY' ? 'DEPUTY' : 'LEADER') as 'LEADER' | 'DEPUTY',
    pendingRequestCount: Number(row.pending_request_count ?? 0),
  }
}

async function audit(
  database: AppDatabase,
  actorId: string,
  action: string,
  entityType: string,
  entityId: string,
  detail: Record<string, unknown>,
) {
  await database.run(
    'INSERT INTO audit_logs (id,actor_id,action,entity_type,entity_id,detail,created_at) VALUES (?,?,?,?,?,?,?)',
    [
      `audit-${randomUUID()}`,
      actorId,
      action,
      entityType,
      entityId,
      JSON.stringify(detail),
      nowIso(),
    ],
  )
}

async function accessibleClubs(
  database: AppDatabase,
  auth: ReturnType<typeof getAuth>,
): Promise<ClubRow[]> {
  return database.all<ClubRow>(
    `SELECT c.*,
            (SELECT COUNT(*) FROM club_memberships cm WHERE cm.club_id=c.id) AS member_count,
            CASE WHEN c.leader_user_id=? THEN 'LEADER' ELSE 'DEPUTY' END AS my_role,
            (SELECT COUNT(*) FROM club_join_requests r WHERE r.club_id=c.id AND r.status='PENDING') AS pending_request_count
       FROM clubs c
      WHERE c.status='ACTIVE'
        AND (
          c.leader_user_id=?
          OR EXISTS (
            SELECT 1 FROM club_memberships m
            WHERE m.club_id=c.id AND m.user_id=? AND m.club_role='DEPUTY'
          )
        )
      ORDER BY c.name`,
    [auth.id, auth.id, auth.id],
  )
}

async function assertClubAccess(
  database: AppDatabase,
  auth: ReturnType<typeof getAuth>,
  clubId: string,
  options?: { allowAdminHr?: boolean; leaderOrAdminOnly?: boolean },
): Promise<ClubRow> {
  const club = await database.get<ClubRow>('SELECT * FROM clubs WHERE id=?', [clubId])
  if (!club) throw new ClubLeaderError(404, 'Không tìm thấy câu lạc bộ.', 'CLUB_NOT_FOUND')
  const isAdminHr = auth.roles.includes('ADMIN') || auth.roles.includes('HR')
  const isLeader = club.leader_user_id === auth.id
  if (options?.leaderOrAdminOnly) {
    if (!isLeader && !isAdminHr)
      throw new ClubLeaderError(
        403,
        'Chỉ Trưởng CLB hoặc Quản trị viên mới có quyền phân công Phó CLB.',
        'NOT_CLUB_LEADER',
      )
    return club
  }
  const deputyRow = await database.get<{ club_role: string }>(
    "SELECT club_role FROM club_memberships WHERE club_id=? AND user_id=? AND club_role='DEPUTY'",
    [clubId, auth.id],
  )
  const isDeputy = Boolean(deputyRow)
  if (isLeader || isDeputy || (options?.allowAdminHr && isAdminHr)) return club
  throw new ClubLeaderError(
    403,
    'Bạn không thuộc Ban chủ nhiệm câu lạc bộ này.',
    'NOT_CLUB_LEADER',
  )
}

async function assertSession(
  database: AppDatabase,
  clubId: string,
  sessionId: string,
): Promise<SessionRow> {
  const session = await database.get<SessionRow>(
    'SELECT * FROM club_sessions WHERE id=? AND club_id=?',
    [sessionId, clubId],
  )
  if (!session) throw new ClubLeaderError(404, 'Không tìm thấy buổi tập.', 'SESSION_NOT_FOUND')
  return session
}

async function clubMembers(
  database: AppDatabase,
  clubId: string,
  leaderUserId?: string | null,
): Promise<ClubMemberRow[]> {
  const rows = await database.all<ClubMemberRow>(
    `SELECT u.id,u.employee_id,u.full_name,u.department,u.company,'CLUB' AS source, m.club_role
       FROM club_memberships m JOIN users u ON u.id=m.user_id
      WHERE m.club_id=?
      UNION
     SELECT u.id,u.employee_id,u.full_name,u.department,u.company,'MHC' AS source, 'MEMBER' AS club_role
       FROM mhc_club_assignments a
       JOIN mhc_members mm ON mm.id=a.member_id AND mm.status='ACTIVE'
       JOIN users u ON u.id=mm.user_id
      WHERE a.club_id=? AND a.ended_at IS NULL`,
    [clubId, clubId],
  )
  const byUser = new Map<string, ClubMemberRow>()
  for (const row of rows) {
    const existing = byUser.get(row.id)
    if (!existing || (existing.source === 'MHC' && row.source === 'CLUB')) byUser.set(row.id, row)
  }
  const normalized = [...byUser.values()].map((row) => ({
    ...row,
    club_role:
      leaderUserId && row.id === leaderUserId
        ? 'LEADER'
        : row.club_role === 'DEPUTY'
          ? 'DEPUTY'
          : 'MEMBER',
  }))
  const order: Record<string, number> = { LEADER: 0, DEPUTY: 1, MEMBER: 2 }
  return normalized.sort(
    (left, right) =>
      (order[left.club_role] ?? 2) - (order[right.club_role] ?? 2) ||
      left.full_name.localeCompare(right.full_name),
  )
}

const sessionInput = z.object({
  title: z.string().trim().min(3).max(160),
  startsAt: z.string().datetime({ offset: true }),
  endsAt: z.string().datetime({ offset: true }),
  location: z.string().trim().min(2).max(200),
  topic: z.string().trim().max(200).optional(),
  coach: z.string().trim().max(120).optional(),
  mhcRequired: z.boolean().optional().default(false),
})

const sessionUpdate = z.object({
  title: z.string().trim().min(3).max(160).optional(),
  startsAt: z.string().datetime({ offset: true }).optional(),
  endsAt: z.string().datetime({ offset: true }).optional(),
  location: z.string().trim().min(2).max(200).optional(),
  topic: z.string().trim().max(200).optional(),
  coach: z.string().trim().max(120).optional(),
  mhcRequired: z.boolean().optional(),
  status: z.enum(SESSION_STATUSES).optional(),
})

const attendanceInput = z.object({
  employeeId: z.string().trim().min(1).max(40),
  status: z.enum(ATTENDANCE_STATUSES),
  reason: z.string().trim().max(500).optional(),
})

export function registerClubLeaderRoutes(app: Express, database: AppDatabase) {
  const leaderOnly = [requireAuth, requireRole('CLUB_LEADER')]

  app.get(
    '/api/my-clubs',
    ...leaderOnly,
    route(async (request, response) => {
      const clubs = await accessibleClubs(database, getAuth(request))
      const activeClubs = await database.get<{ count: number }>(
        "SELECT COUNT(*) AS count FROM clubs WHERE status='ACTIVE'",
      )
      response.json({
        data: clubs.map(mapClub),
        meta: { hasActiveClubs: Number(activeClubs?.count ?? 0) > 0 },
      })
    }),
  )

  app.patch(
    '/api/my-clubs/:clubId/branding',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const clubId = String(request.params.clubId)
      const club = await database.get<ClubRow>('SELECT * FROM clubs WHERE id=?', [clubId])
      if (!club) throw new ClubLeaderError(404, 'Không tìm thấy câu lạc bộ.', 'CLUB_NOT_FOUND')

      const isAdmin = auth.roles.includes('ADMIN')
      const isLeader = club.leader_user_id === auth.id
      const deputyRow = await database.get<{ club_role: string }>(
        "SELECT club_role FROM club_memberships WHERE club_id=? AND user_id=? AND club_role='DEPUTY'",
        [clubId, auth.id],
      )
      const isDeputy = Boolean(deputyRow)

      if (!isLeader && !isDeputy && !isAdmin) {
        throw new ClubLeaderError(
          403,
          'Chỉ Trưởng CLB, Phó CLB hoặc Quản trị viên (Admin) mới có quyền đổi ảnh bìa và logo CLB.',
          'FORBIDDEN',
        )
      }

      const imageInput = z
        .string()
        .trim()
        .refine(
          (val) => !val || val.startsWith('/uploads/') || val.startsWith('/assets/'),
          'Đường dẫn ảnh không hợp lệ.',
        )
      const parsed = z
        .object({
          imageUrl: imageInput.nullable().optional(),
          logoUrl: imageInput.nullable().optional(),
        })
        .safeParse(request.body)
      if (!parsed.success) {
        throw new ClubLeaderError(400, 'Dữ liệu hình ảnh CLB không hợp lệ.', 'VALIDATION_ERROR')
      }

      const updates: string[] = []
      const params: unknown[] = []
      if (parsed.data.imageUrl !== undefined) {
        updates.push('image_url=?')
        params.push(parsed.data.imageUrl || null)
      }
      if (parsed.data.logoUrl !== undefined) {
        updates.push('logo_url=?')
        params.push(parsed.data.logoUrl || null)
      }

      if (updates.length > 0) {
        params.push(clubId)
        await database.run(`UPDATE clubs SET ${updates.join(',')} WHERE id=?`, params)
        await audit(database, auth.id, 'CLUB_UPDATE_BRANDING', 'club', clubId, {
          clubName: club.name,
          updatedFields: Object.keys(parsed.data),
        })
      }

      const updated = await database.get<ClubRow>('SELECT * FROM clubs WHERE id=?', [clubId])
      response.json({ data: mapClub(updated!) })
    }),
  )

  app.get(
    '/api/my-clubs/:clubId/sessions',
    ...leaderOnly,
    route(async (request, response) => {
      const auth = getAuth(request)
      const clubId = String(request.params.clubId)
      await assertClubAccess(database, auth, clubId)
      const from = parseDate(request.query.from)
      const to = parseDate(request.query.to)
      const rows = await database.all<SessionRow>(
        'SELECT * FROM club_sessions WHERE club_id=? ORDER BY starts_at ASC',
        [clubId],
      )
      response.json({
        data: rows.filter((row) => inRange(row.starts_at, from, to)).map(mapSession),
      })
    }),
  )

  app.post(
    '/api/my-clubs/:clubId/sessions',
    ...leaderOnly,
    route(async (request, response) => {
      const auth = getAuth(request)
      const clubId = String(request.params.clubId)
      const club = await assertClubAccess(database, auth, clubId)
      const parsed = sessionInput.safeParse(request.body)
      if (!parsed.success)
        throw new ClubLeaderError(400, 'Thông tin buổi tập không hợp lệ.', 'VALIDATION_ERROR')
      if (new Date(parsed.data.endsAt) <= new Date(parsed.data.startsAt))
        throw new ClubLeaderError(400, 'Giờ kết thúc phải sau giờ bắt đầu.', 'INVALID_DATE_RANGE')
      if (parsed.data.mhcRequired && !truthy(club.mhc_eligible))
        throw new ClubLeaderError(
          400,
          'Câu lạc bộ này không đủ điều kiện gắn cờ MHC.',
          'CLUB_NOT_MHC_ELIGIBLE',
        )
      const id = `session-${randomUUID()}`
      await database.run(
        `INSERT INTO club_sessions
         (id,club_id,title,starts_at,ends_at,location,topic,coach,mhc_required,status,created_by,created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          id,
          clubId,
          parsed.data.title,
          parsed.data.startsAt,
          parsed.data.endsAt,
          parsed.data.location,
          parsed.data.topic ?? null,
          parsed.data.coach ?? null,
          parsed.data.mhcRequired,
          'SCHEDULED',
          auth.id,
          nowIso(),
        ],
      )
      await audit(database, auth.id, 'CLUB_LEADER_CREATE_SESSION', 'club_session', id, {
        clubId,
      })
      const memberRows = await database.all<{ user_id: string }>(
        'SELECT user_id FROM club_memberships WHERE club_id=?',
        [clubId],
      )
      await notifyUsers(
        database,
        memberRows.map((row) => row.user_id).filter((uid) => uid !== auth.id),
        {
          category: 'CLUB',
          title: `Lịch sinh hoạt mới · ${club.name}`,
          description: `${parsed.data.title} tại ${parsed.data.location}.`,
          href: `/clubs/${clubId}`,
          actionLabel: 'Xem lịch CLB',
        },
      )
      const row = await database.get<SessionRow>('SELECT * FROM club_sessions WHERE id=?', [id])
      response.status(201).json({ data: mapSession(row!) })
    }),
  )

  app.patch(
    '/api/my-clubs/:clubId/sessions/:sessionId',
    ...leaderOnly,
    route(async (request, response) => {
      const auth = getAuth(request)
      const clubId = String(request.params.clubId)
      const club = await assertClubAccess(database, auth, clubId)
      const sessionId = String(request.params.sessionId)
      const session = await assertSession(database, clubId, sessionId)
      const parsed = sessionUpdate.safeParse(request.body)
      if (!parsed.success)
        throw new ClubLeaderError(400, 'Thông tin buổi tập không hợp lệ.', 'VALIDATION_ERROR')
      const startsAt = parsed.data.startsAt ?? session.starts_at
      const endsAt = parsed.data.endsAt ?? session.ends_at
      if (new Date(endsAt) <= new Date(startsAt))
        throw new ClubLeaderError(400, 'Giờ kết thúc phải sau giờ bắt đầu.', 'INVALID_DATE_RANGE')
      if (parsed.data.mhcRequired && !truthy(club.mhc_eligible))
        throw new ClubLeaderError(
          400,
          'Câu lạc bộ này không đủ điều kiện gắn cờ MHC.',
          'CLUB_NOT_MHC_ELIGIBLE',
        )
      const updates: string[] = []
      const params: unknown[] = []
      if (parsed.data.title !== undefined) {
        updates.push('title=?')
        params.push(parsed.data.title)
      }
      if (parsed.data.startsAt !== undefined) {
        updates.push('starts_at=?')
        params.push(parsed.data.startsAt)
      }
      if (parsed.data.endsAt !== undefined) {
        updates.push('ends_at=?')
        params.push(parsed.data.endsAt)
      }
      if (parsed.data.location !== undefined) {
        updates.push('location=?')
        params.push(parsed.data.location)
      }
      if (parsed.data.topic !== undefined) {
        updates.push('topic=?')
        params.push(parsed.data.topic)
      }
      if (parsed.data.coach !== undefined) {
        updates.push('coach=?')
        params.push(parsed.data.coach)
      }
      if (parsed.data.mhcRequired !== undefined) {
        updates.push('mhc_required=?')
        params.push(parsed.data.mhcRequired)
      }
      if (parsed.data.status !== undefined) {
        updates.push('status=?')
        params.push(parsed.data.status)
      }
      if (updates.length > 0) {
        params.push(sessionId)
        await database.run(`UPDATE club_sessions SET ${updates.join(',')} WHERE id=?`, params)
        await audit(database, auth.id, 'CLUB_LEADER_UPDATE_SESSION', 'club_session', sessionId, {
          fields: Object.keys(parsed.data),
        })
      }
      const row = await database.get<SessionRow>('SELECT * FROM club_sessions WHERE id=?', [
        sessionId,
      ])
      response.json({ data: mapSession(row!) })
    }),
  )

  app.get(
    '/api/my-clubs/:clubId/members',
    ...leaderOnly,
    route(async (request, response) => {
      const auth = getAuth(request)
      const clubId = String(request.params.clubId)
      const club = await assertClubAccess(database, auth, clubId)
      const members = await clubMembers(database, clubId, club.leader_user_id)
      response.json({
        data: members.map((member) => ({
          userId: member.id,
          employeeId: member.employee_id,
          name: member.full_name,
          department: member.department,
          company: member.company,
          source: member.source,
          clubRole: member.club_role,
        })),
      })
    }),
  )

  app.get(
    '/api/my-clubs/:clubId/join-requests',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const clubId = String(request.params.clubId)
      await assertClubAccess(database, auth, clubId, { allowAdminHr: true })
      const rows = await database.all<{
        id: string
        club_id: string
        user_id: string
        employee_id: string
        full_name: string
        department: string
        company: string
        note: string | null
        status: string
        review_note: string | null
        reviewed_at: string | null
        reviewer_name: string | null
        created_at: string
      }>(
        `SELECT r.id, r.club_id, r.user_id, u.employee_id, u.full_name, u.department, u.company,
                r.note, r.status, r.review_note, r.reviewed_at, rv.full_name AS reviewer_name, r.created_at
         FROM club_join_requests r
         JOIN users u ON u.id = r.user_id
         LEFT JOIN users rv ON rv.id = r.reviewed_by
         WHERE r.club_id = ?
         ORDER BY CASE WHEN r.status = 'PENDING' THEN 0 ELSE 1 END, r.created_at DESC
         LIMIT 50`,
        [clubId],
      )
      response.json({
        data: rows.map((row) => ({
          id: row.id,
          clubId: row.club_id,
          userId: row.user_id,
          employeeId: row.employee_id,
          name: row.full_name,
          department: row.department,
          company: row.company,
          note: row.note,
          status: row.status,
          reviewNote: row.review_note,
          reviewedAt: row.reviewed_at,
          reviewerName: row.reviewer_name,
          createdAt: row.created_at,
        })),
      })
    }),
  )

  app.post(
    '/api/my-clubs/:clubId/join-requests/:requestId/review',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const clubId = String(request.params.clubId)
      const requestId = String(request.params.requestId)
      const club = await assertClubAccess(database, auth, clubId, { allowAdminHr: true })
      const parsed = z
        .object({
          decision: z.enum(['APPROVE', 'REJECT']),
          reviewNote: z.string().trim().max(300).optional(),
        })
        .safeParse(request.body)
      if (!parsed.success)
        throw new ClubLeaderError(400, 'Dữ liệu xét duyệt không hợp lệ.', 'VALIDATION_ERROR')

      const joinRequest = await database.get<{
        id: string
        user_id: string
        status: string
      }>('SELECT id, user_id, status FROM club_join_requests WHERE id=? AND club_id=?', [
        requestId,
        clubId,
      ])
      if (!joinRequest)
        throw new ClubLeaderError(404, 'Không tìm thấy yêu cầu gia nhập.', 'REQUEST_NOT_FOUND')
      if (joinRequest.status !== 'PENDING')
        throw new ClubLeaderError(409, 'Yêu cầu này đã được xử lý trước đó.', 'ALREADY_REVIEWED')

      const now = nowIso()
      const reviewNote = parsed.data.reviewNote?.trim() || null
      const nextStatus = parsed.data.decision === 'APPROVE' ? 'APPROVED' : 'REJECTED'

      await database.transaction(async (transaction) => {
        await transaction.run(
          'UPDATE club_join_requests SET status=?, reviewed_by=?, reviewed_at=?, review_note=? WHERE id=?',
          [nextStatus, auth.id, now, reviewNote, requestId],
        )
        if (parsed.data.decision === 'APPROVE') {
          const alreadyMember = await transaction.get(
            'SELECT club_id FROM club_memberships WHERE club_id=? AND user_id=?',
            [clubId, joinRequest.user_id],
          )
          if (!alreadyMember) {
            await transaction.run(
              "INSERT INTO club_memberships (club_id, user_id, joined_at, source, club_role) VALUES (?, ?, ?, 'SELF', 'MEMBER')",
              [clubId, joinRequest.user_id, now],
            )
            await transaction.run('UPDATE clubs SET member_count = member_count + 1 WHERE id=?', [
              clubId,
            ])
          }
        }
      })

      if (parsed.data.decision === 'APPROVE') {
        await recordClubJoinPoints(database, {
          userId: joinRequest.user_id,
          clubId,
          clubName: club.name,
          createdAt: now,
        }).catch(() => {})
      }

      await database.run(
        `INSERT INTO notifications (id,user_id,category,title,description,href,action_label,is_read,created_at)
         VALUES (?,?,?,?,?,?,?,0,?)`,
        [
          `notif-${randomUUID()}`,
          joinRequest.user_id,
          'CLUB',
          parsed.data.decision === 'APPROVE'
            ? `Chào mừng bạn gia nhập ${club.name}`
            : `Yêu cầu gia nhập ${club.name} chưa được duyệt`,
          parsed.data.decision === 'APPROVE'
            ? `Ban chủ nhiệm ${club.name} đã chấp nhận yêu cầu tham gia của bạn.${reviewNote ? ` Ghi chú: "${reviewNote}"` : ''}`
            : `Ban chủ nhiệm ${club.name} chưa chấp nhận yêu cầu tham gia lần này.${reviewNote ? ` Lý do: "${reviewNote}"` : ''}`,
          `/clubs/${clubId}`,
          'Xem CLB',
          now,
        ],
      )

      await audit(
        database,
        auth.id,
        parsed.data.decision === 'APPROVE' ? 'CLUB_JOIN_APPROVE' : 'CLUB_JOIN_REJECT',
        'club',
        clubId,
        { requestId, userId: joinRequest.user_id, reviewNote },
      )

      response.json({
        data: {
          id: requestId,
          status: nextStatus,
          reviewedAt: now,
          reviewNote,
        },
      })
    }),
  )

  app.patch(
    '/api/my-clubs/:clubId/members/:userId/role',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const clubId = String(request.params.clubId)
      const targetUserId = String(request.params.userId)
      const club = await assertClubAccess(database, auth, clubId, { leaderOrAdminOnly: true })
      if (club.leader_user_id === targetUserId)
        throw new ClubLeaderError(
          400,
          'Không thể thay đổi vai trò của Trưởng CLB tại đây.',
          'CANNOT_CHANGE_LEADER',
        )
      const parsed = z
        .object({
          clubRole: z.enum(['DEPUTY', 'MEMBER']),
        })
        .safeParse(request.body)
      if (!parsed.success)
        throw new ClubLeaderError(400, 'Vai trò thành viên không hợp lệ.', 'VALIDATION_ERROR')

      const targetUser = await database.get<{ id: string; full_name: string; roles: string }>(
        'SELECT id, full_name, roles FROM users WHERE id=?',
        [targetUserId],
      )
      if (!targetUser)
        throw new ClubLeaderError(404, 'Không tìm thấy thành viên.', 'USER_NOT_FOUND')

      const now = nowIso()
      const existingMembership = await database.get<{ club_id: string }>(
        'SELECT club_id FROM club_memberships WHERE club_id=? AND user_id=?',
        [clubId, targetUserId],
      )
      if (existingMembership) {
        await database.run(
          'UPDATE club_memberships SET club_role=? WHERE club_id=? AND user_id=?',
          [parsed.data.clubRole, clubId, targetUserId],
        )
      } else {
        await database.run(
          "INSERT INTO club_memberships (club_id, user_id, joined_at, source, club_role) VALUES (?, ?, ?, 'SELF', ?)",
          [clubId, targetUserId, now, parsed.data.clubRole],
        )
        await database.run('UPDATE clubs SET member_count = member_count + 1 WHERE id=?', [clubId])
      }

      const roles = JSON.parse(targetUser.roles) as string[]
      if (parsed.data.clubRole === 'DEPUTY') {
        if (!roles.includes('CLUB_LEADER')) {
          await database.run('UPDATE users SET roles=? WHERE id=?', [
            JSON.stringify([...roles, 'CLUB_LEADER']),
            targetUserId,
          ])
        }
      } else {
        const stillLeadsOrDeputy = await database.get(
          `SELECT 1 AS found FROM clubs WHERE leader_user_id=?
           UNION
           SELECT 1 AS found FROM club_memberships WHERE user_id=? AND club_role='DEPUTY'
           LIMIT 1`,
          [targetUserId, targetUserId],
        )
        if (!stillLeadsOrDeputy && roles.includes('CLUB_LEADER')) {
          await database.run('UPDATE users SET roles=? WHERE id=?', [
            JSON.stringify(roles.filter((role) => role !== 'CLUB_LEADER')),
            targetUserId,
          ])
        }
      }

      await database.run(
        `INSERT INTO notifications (id,user_id,category,title,description,href,action_label,is_read,created_at)
         VALUES (?,?,?,?,?,?,?,0,?)`,
        [
          `notif-${randomUUID()}`,
          targetUserId,
          'CLUB',
          parsed.data.clubRole === 'DEPUTY'
            ? `Bạn được phân công làm Phó CLB ${club.name}`
            : `Cập nhật vai trò tại ${club.name}`,
          parsed.data.clubRole === 'DEPUTY'
            ? `Bạn hiện thuộc Ban chủ nhiệm ${club.name} và có quyền xét duyệt thành viên mới, tạo lịch sinh hoạt và điểm danh.`
            : `Vai trò của bạn tại ${club.name} đã được chuyển về Thành viên.`,
          parsed.data.clubRole === 'DEPUTY' ? `/my-club?club=${clubId}` : `/clubs/${clubId}`,
          parsed.data.clubRole === 'DEPUTY' ? 'Mở quản lý CLB' : 'Xem CLB',
          now,
        ],
      )

      await audit(database, auth.id, 'CLUB_MEMBER_ROLE_UPDATE', 'club', clubId, {
        targetUserId,
        targetName: targetUser.full_name,
        clubRole: parsed.data.clubRole,
      })
      await syncUserBadges(database, targetUserId, true).catch(() => {})

      response.json({
        data: {
          clubId,
          userId: targetUserId,
          clubRole: parsed.data.clubRole,
        },
      })
    }),
  )

  app.get(
    '/api/my-clubs/:clubId/sessions/:sessionId/attendance',
    ...leaderOnly,
    route(async (request, response) => {
      const auth = getAuth(request)
      const clubId = String(request.params.clubId)
      await assertClubAccess(database, auth, clubId)
      const session = await assertSession(database, clubId, String(request.params.sessionId))
      const [members, attendance] = await Promise.all([
        clubMembers(database, clubId),
        database.all<AttendanceRow>('SELECT * FROM session_attendance WHERE session_id=?', [
          session.id,
        ]),
      ])
      const byUser = new Map(attendance.map((row) => [row.user_id, row]))
      const sensitive = canViewMhcSensitive(auth.roles)
      response.json({
        session: mapSession(session),
        data: members.map((member) => {
          const record = byUser.get(member.id)
          return {
            userId: member.id,
            employeeId: member.employee_id,
            name: member.full_name,
            department: member.department,
            company: member.company,
            source: member.source,
            status: record?.status ?? null,
            reason: maskMhcReason(record?.reason, sensitive),
            attendanceId: record?.id ?? null,
            recordedAt: record?.recorded_at ?? null,
          }
        }),
      })
    }),
  )

  app.post(
    '/api/my-clubs/:clubId/sessions/:sessionId/attendance',
    ...leaderOnly,
    route(async (request, response) => {
      const auth = getAuth(request)
      const clubId = String(request.params.clubId)
      const club = await assertClubAccess(database, auth, clubId)
      const session = await assertSession(database, clubId, String(request.params.sessionId))
      const sensitive = canViewMhcSensitive(auth.roles)
      const parsed = attendanceInput.safeParse(request.body)
      if (!parsed.success)
        throw new ClubLeaderError(400, 'Dữ liệu điểm danh không hợp lệ.', 'VALIDATION_ERROR')
      if (parsed.data.reason !== undefined && !sensitive)
        throw new ClubLeaderError(
          403,
          'Bạn không có quyền nhập lý do sức khỏe nhạy cảm.',
          'SENSITIVE_DATA_FORBIDDEN',
        )
      const members = await clubMembers(database, clubId)
      const member = members.find(
        (item) => item.employee_id.toUpperCase() === parsed.data.employeeId.toUpperCase(),
      )
      if (!member)
        throw new ClubLeaderError(
          400,
          'Nhân viên không thuộc câu lạc bộ này.',
          'MEMBER_NOT_IN_CLUB',
        )
      const now = nowIso()
      await database.run(
        `INSERT INTO session_attendance
         (id,session_id,user_id,status,reason,recorded_by,recorded_at,source)
         VALUES (?,?,?,?,?,?,?,?)
         ON CONFLICT(session_id,user_id) DO UPDATE SET
           status=excluded.status,reason=COALESCE(excluded.reason,reason),
           recorded_by=excluded.recorded_by,recorded_at=excluded.recorded_at,source='MANUAL'`,
        [
          `attendance-${randomUUID()}`,
          session.id,
          member.id,
          parsed.data.status,
          parsed.data.reason ?? null,
          auth.id,
          now,
          'MANUAL',
        ],
      )
      await audit(database, auth.id, 'CLUB_LEADER_ATTENDANCE', 'club_session', session.id, {
        employeeId: member.employee_id,
        status: parsed.data.status,
      })
      if (parsed.data.status === 'PRESENT') {
        await recordClubSessionAttendancePoints(database, {
          userId: member.id,
          sessionId: session.id,
          clubId,
          clubName: club.name,
          sessionTitle: session.title,
          mhcRequired: Boolean(session.mhc_required),
          createdAt: now,
        }).catch(() => {})
      }
      response.json({
        data: {
          sessionId: session.id,
          userId: member.id,
          employeeId: member.employee_id,
          status: parsed.data.status,
          reason: maskMhcReason(parsed.data.reason, sensitive),
          recordedAt: now,
        },
      })
    }),
  )

  app.patch(
    '/api/my-clubs/:clubId/visibility',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const clubId = String(request.params.clubId)
      const club = await assertClubAccess(database, auth, clubId)
      const isLeader = club.leader_user_id === auth.id
      const isAdmin = auth.roles.includes('ADMIN')
      const deputyRow = await database.get<{ club_role: string }>(
        "SELECT club_role FROM club_memberships WHERE club_id=? AND user_id=? AND club_role='DEPUTY'",
        [clubId, auth.id],
      )
      if (!isLeader && !deputyRow && !isAdmin) {
        throw new ClubLeaderError(
          403,
          'Chỉ Trưởng CLB, Phó CLB hoặc Quản trị viên mới được đổi chế độ hoạt động CLB.',
          'FORBIDDEN',
        )
      }
      const parsed = z
        .object({ visibility: z.enum(['PUBLIC', 'PRIVATE']) })
        .safeParse(request.body)
      if (!parsed.success) {
        throw new ClubLeaderError(400, 'Chế độ hoạt động không hợp lệ.', 'VALIDATION_ERROR')
      }
      const prevVisRow = await database.get<{ visibility: string | null }>(
        'SELECT visibility FROM clubs WHERE id=?',
        [clubId],
      )
      const previousVisibility: 'PUBLIC' | 'PRIVATE' =
        (prevVisRow?.visibility ?? 'PUBLIC') === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC'
      await database.run('UPDATE clubs SET visibility=? WHERE id=?', [
        parsed.data.visibility,
        clubId,
      ])
      await recordClubVisibilityChange(
        database,
        clubId,
        previousVisibility,
        parsed.data.visibility,
        auth.id,
      ).catch(() => {})
      await audit(database, auth.id, 'CLUB_VISIBILITY_UPDATE', 'club', clubId, {
        clubName: club.name,
        previousVisibility,
        visibility: parsed.data.visibility,
      })
      response.json({ data: { id: clubId, visibility: parsed.data.visibility } })
    }),
  )

  app.post(
    '/api/my-clubs/:clubId/members',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const clubId = String(request.params.clubId)
      const club = await assertClubAccess(database, auth, clubId)
      const parsed = z.object({ userId: z.string().trim().min(1) }).safeParse(request.body)
      if (!parsed.success) {
        throw new ClubLeaderError(400, 'Vui lòng chọn nhân viên cần thêm.', 'VALIDATION_ERROR')
      }
      const target = await database.get<{
        id: string
        employee_id: string
        full_name: string
        department: string
        company: string
      }>('SELECT id,employee_id,full_name,department,company FROM users WHERE id=?', [
        parsed.data.userId,
      ])
      if (!target) {
        throw new ClubLeaderError(404, 'Không tìm thấy nhân viên này.', 'USER_NOT_FOUND')
      }
      const existing = await database.get(
        'SELECT club_id FROM club_memberships WHERE club_id=? AND user_id=?',
        [clubId, target.id],
      )
      if (existing) {
        throw new ClubLeaderError(
          409,
          `${target.full_name} đã là thành viên của ${club.name}.`,
          'ALREADY_MEMBER',
        )
      }
      const now = nowIso()
      await database.transaction(async (tx) => {
        await tx.run(
          "INSERT INTO club_memberships (club_id, user_id, joined_at, source, club_role) VALUES (?, ?, ?, 'INVITED', 'MEMBER')",
          [clubId, target.id, now],
        )
        await tx.run('UPDATE clubs SET member_count = member_count + 1 WHERE id=?', [clubId])
        await tx.run(
          "UPDATE club_join_requests SET status='APPROVED', reviewed_by=?, reviewed_at=? WHERE club_id=? AND user_id=? AND status='PENDING'",
          [auth.id, now, clubId, target.id],
        )
      })
      await recordClubJoinPoints(database, {
        userId: target.id,
        clubId,
        clubName: club.name,
        createdAt: now,
      }).catch(() => {})
      await notifyUsers(database, [target.id], {
        category: 'CLUB',
        title: `Bạn đã được thêm vào ${club.name}`,
        description: `Ban chủ nhiệm ${club.name} đã mời bạn tham gia câu lạc bộ.`,
        href: `/clubs/${clubId}`,
        actionLabel: 'Xem CLB',
      })
      await audit(database, auth.id, 'CLUB_MEMBER_ADD', 'club', clubId, {
        clubName: club.name,
        targetName: target.full_name,
        targetEmployeeId: target.employee_id,
      })
      response.status(201).json({
        data: {
          userId: target.id,
          employeeId: target.employee_id,
          name: target.full_name,
          department: target.department,
          company: target.company,
          clubRole: 'MEMBER',
        },
      })
    }),
  )

  app.post(
    '/api/my-clubs/:clubId/invite-link',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const clubId = String(request.params.clubId)
      const club = await assertClubAccess(database, auth, clubId)
      const inviteCode = randomBytes(9).toString('base64url')
      await database.run('UPDATE clubs SET invite_code=? WHERE id=?', [inviteCode, clubId])
      await audit(database, auth.id, 'CLUB_INVITE_LINK_GENERATE', 'club', clubId, {
        clubName: club.name,
      })
      response.json({ data: { id: clubId, inviteCode } })
    }),
  )

  app.delete(
    '/api/my-clubs/:clubId/sessions/:sessionId',
    ...leaderOnly,
    route(async (request, response) => {
      const auth = getAuth(request)
      const clubId = String(request.params.clubId)
      const club = await assertClubAccess(database, auth, clubId)
      const sessionId = String(request.params.sessionId)
      const session = await assertSession(database, clubId, sessionId)
      await database.transaction(async (tx) => {
        await tx.run('DELETE FROM session_attendance WHERE session_id=?', [sessionId])
        await tx.run('DELETE FROM club_sessions WHERE id=? AND club_id=?', [sessionId, clubId])
      })
      await audit(database, auth.id, 'CLUB_LEADER_DELETE_SESSION', 'club_session', sessionId, {
        clubId,
        clubName: club.name,
        title: session.title,
      })
      response.status(204).send()
    }),
  )
}
