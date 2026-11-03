import { randomUUID } from 'node:crypto'
import type { Express, NextFunction, Request, Response } from 'express'
import { z } from 'zod'

import { getAuth, requireAuth, requireRole } from './auth.js'
import type { AppDatabase } from './data-store.js'
import { canViewMhcSensitive, maskMhcReason } from './mhc-privacy.js'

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
    "SELECT * FROM clubs WHERE leader_user_id=? AND status='ACTIVE' ORDER BY name",
    [auth.id],
  )
}

async function assertClubAccess(
  database: AppDatabase,
  auth: ReturnType<typeof getAuth>,
  clubId: string,
): Promise<ClubRow> {
  if (!auth.roles.includes('CLUB_LEADER'))
    throw new ClubLeaderError(403, 'Bạn không có quyền quản lý câu lạc bộ.', 'NOT_CLUB_LEADER')
  const club = await database.get<ClubRow>('SELECT * FROM clubs WHERE id=?', [clubId])
  if (!club) throw new ClubLeaderError(404, 'Không tìm thấy câu lạc bộ.', 'CLUB_NOT_FOUND')
  if (club.leader_user_id !== auth.id)
    throw new ClubLeaderError(403, 'Bạn không phải trưởng câu lạc bộ này.', 'NOT_CLUB_LEADER')
  return club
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

async function clubMembers(database: AppDatabase, clubId: string): Promise<ClubMemberRow[]> {
  const rows = await database.all<ClubMemberRow>(
    `SELECT u.id,u.employee_id,u.full_name,u.department,u.company,'CLUB' AS source
       FROM club_memberships m JOIN users u ON u.id=m.user_id
      WHERE m.club_id=?
      UNION
     SELECT u.id,u.employee_id,u.full_name,u.department,u.company,'MHC' AS source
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
  return [...byUser.values()].sort((left, right) => left.full_name.localeCompare(right.full_name))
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
      await assertClubAccess(database, auth, clubId)
      const members = await clubMembers(database, clubId)
      response.json({
        data: members.map((member) => ({
          userId: member.id,
          employeeId: member.employee_id,
          name: member.full_name,
          department: member.department,
          company: member.company,
          source: member.source,
        })),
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
      await assertClubAccess(database, auth, clubId)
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
}
