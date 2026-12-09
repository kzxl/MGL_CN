import type { Express, NextFunction, Request, Response } from 'express'

import { getAuth, requireAuth, requireRole } from './auth.js'
import type { AppDatabase } from './data-store.js'

type ClubRow = {
  id: string
  name: string
  category: string
  member_count: number
  mhc_eligible: number | boolean
}

type SessionRow = {
  id: string
  club_id: string
  starts_at: string
  status: string
}

type AttendanceRow = {
  session_id: string
  user_id: string
  status: string
}

type CountRow = { club_id: string; count: number }

class StatsError extends Error {
  constructor(
    readonly status: number,
    message: string,
  ) {
    super(message)
    this.name = 'StatsError'
  }
}

function route(handler: (request: Request, response: Response) => Promise<unknown>) {
  return async (request: Request, response: Response, next: NextFunction) => {
    try {
      await handler(request, response)
    } catch (error) {
      if (error instanceof StatsError) {
        response.status(error.status).json({ error: 'INVALID_RANGE', message: error.message })
        return
      }
      next(error)
    }
  }
}

function isoOrUndefined(value: unknown): string | undefined {
  if (typeof value !== 'string' || !value.trim()) return undefined
  const date = new Date(value)
  return Number.isNaN(date.getTime()) ? undefined : date.toISOString()
}

function percent(part: number, total: number): number {
  if (total <= 0) return 0
  return Math.round((part / total) * 1000) / 10
}

export function registerClubActivityStatsRoutes(app: Express, database: AppDatabase) {
  const statsHandler = route(async (request: Request, response: Response) => {
    const now = new Date()
    const defaultFrom = new Date(Date.UTC(now.getUTCFullYear(), 0, 1)).toISOString()
    const from = isoOrUndefined(request.query.from) ?? defaultFrom
    const to = isoOrUndefined(request.query.to) ?? now.toISOString()
    if (new Date(to) < new Date(from)) throw new StatsError(400, 'Khoảng thời gian không hợp lệ.')

    const auth = getAuth(request)
    const isAdminOrHr = auth.roles.includes('ADMIN') || auth.roles.includes('HR') ? 1 : 0

    const [clubs, sessions, attendance, memberships, mhcMembers, tournaments] = await Promise.all([
      database.all<ClubRow>(
        `SELECT c.id,c.name,c.category,c.member_count,c.mhc_eligible
           FROM clubs c
          WHERE c.status='ACTIVE'
            AND (? = 1 OR COALESCE(c.visibility, 'PUBLIC') = 'PUBLIC' OR c.leader_user_id = ?
                 OR EXISTS (SELECT 1 FROM club_memberships m WHERE m.club_id = c.id AND m.user_id = ?))
          ORDER BY c.name`,
        [isAdminOrHr, auth.id, auth.id],
      ),
      database.all<SessionRow>(
        `SELECT id,club_id,starts_at,status FROM club_sessions
              WHERE starts_at>=? AND starts_at<=? ORDER BY starts_at ASC`,
        [from, to],
      ),
      database.all<AttendanceRow>(
        `SELECT a.session_id,a.user_id,a.status
               FROM session_attendance a JOIN club_sessions s ON s.id=a.session_id
              WHERE s.starts_at>=? AND s.starts_at<=?`,
        [from, to],
      ),
      database.all<CountRow>(
        'SELECT club_id,COUNT(*) AS count FROM club_memberships GROUP BY club_id',
      ),
      database.all<CountRow>(
        `SELECT a.club_id,COUNT(DISTINCT m.id) AS count
               FROM mhc_club_assignments a
               JOIN mhc_members m ON m.id=a.member_id AND m.status='ACTIVE'
              WHERE a.ended_at IS NULL
              GROUP BY a.club_id`,
      ),
      database.all<{ kind: string; status: string; count: number }>(
        `SELECT t.kind,t.status,COUNT(*) AS count
           FROM tournaments t
           LEFT JOIN clubs c ON c.id = t.club_id
          WHERE (t.club_id IS NULL OR ? = 1 OR COALESCE(c.visibility, 'PUBLIC') = 'PUBLIC' OR c.leader_user_id = ?
                 OR EXISTS (SELECT 1 FROM club_memberships m WHERE m.club_id = c.id AND m.user_id = ?))
          GROUP BY t.kind,t.status`,
        [isAdminOrHr, auth.id, auth.id],
      ),
    ])

    const membershipByClub = new Map(memberships.map((row) => [row.club_id, Number(row.count)]))
    const mhcByClub = new Map(mhcMembers.map((row) => [row.club_id, Number(row.count)]))
    const sessionsByClub = new Map<string, SessionRow[]>()
    for (const session of sessions) {
      const list = sessionsByClub.get(session.club_id) ?? []
      list.push(session)
      sessionsByClub.set(session.club_id, list)
    }
    const attendanceBySession = new Map<string, AttendanceRow[]>()
    for (const item of attendance) {
      const list = attendanceBySession.get(item.session_id) ?? []
      list.push(item)
      attendanceBySession.set(item.session_id, list)
    }

    const clubStats = clubs.map((club) => {
      const clubSessions = sessionsByClub.get(club.id) ?? []
      const clubAttendance = clubSessions.flatMap(
        (session) => attendanceBySession.get(session.id) ?? [],
      )
      const present = clubAttendance.filter((item) => item.status === 'PRESENT').length
      const absent = clubAttendance.filter((item) => item.status === 'ABSENT').length
      const excused = clubAttendance.filter((item) => item.status === 'EXCUSED').length
      const totalAttendance = present + absent + excused
      const uniqueParticipants = new Set(clubAttendance.map((item) => item.user_id)).size
      const activityScore = clubSessions.length * 5 + present * 2 + uniqueParticipants * 3
      return {
        id: club.id,
        name: club.name,
        category: club.category,
        memberCount: membershipByClub.get(club.id) ?? Number(club.member_count),
        mhcMemberCount: mhcByClub.get(club.id) ?? 0,
        mhcEligible: club.mhc_eligible === true || Number(club.mhc_eligible) === 1,
        sessionCount: clubSessions.length,
        completedSessions: clubSessions.filter((session) => session.status === 'COMPLETED').length,
        present,
        absent,
        excused,
        attendanceRecords: totalAttendance,
        attendanceRate: percent(present, totalAttendance),
        uniqueParticipants,
        activityScore,
      }
    })

    const topClubs = [...clubStats]
      .sort(
        (left, right) =>
          right.activityScore - left.activityScore ||
          right.sessionCount - left.sessionCount ||
          right.present - left.present,
      )

    const categoryMap = new Map<
      string,
      {
        category: string
        clubCount: number
        sessionCount: number
        present: number
        score: number
      }
    >()
    for (const club of clubStats) {
      const current = categoryMap.get(club.category) ?? {
        category: club.category,
        clubCount: 0,
        sessionCount: 0,
        present: 0,
        score: 0,
      }
      current.clubCount += 1
      current.sessionCount += club.sessionCount
      current.present += club.present
      current.score += club.activityScore
      categoryMap.set(club.category, current)
    }
    const categories = [...categoryMap.values()].sort(
      (left, right) => right.score - left.score || right.sessionCount - left.sessionCount,
    )

    const monthlyMap = new Map<string, { month: string; sessions: number; present: number }>()
    for (const session of sessions) {
      const month = session.starts_at.slice(0, 7)
      const current = monthlyMap.get(month) ?? { month, sessions: 0, present: 0 }
      current.sessions += 1
      current.present += (attendanceBySession.get(session.id) ?? []).filter(
        (item) => item.status === 'PRESENT',
      ).length
      monthlyMap.set(month, current)
    }
    const monthly = [...monthlyMap.values()].sort((left, right) =>
      left.month.localeCompare(right.month),
    )

    const sportSessions = clubStats
      .filter((club) => club.category === 'SPORT')
      .reduce((sum, club) => sum + club.sessionCount, 0)
    const nonSportSessions = clubStats
      .filter((club) => club.category !== 'SPORT')
      .reduce((sum, club) => sum + club.sessionCount, 0)
    const recommendedKind = sportSessions >= nonSportSessions ? 'SPORTS_FESTIVAL' : 'FOLK_GAMES'
    const recommendationReasons = [
      `Nhóm CLB Thể thao có ${sportSessions} buổi, các nhóm khác có ${nonSportSessions} buổi trong kỳ.`,
      topClubs[0]
        ? `CLB hoạt động mạnh nhất: ${topClubs[0].name} (${topClubs[0].sessionCount} buổi, ${topClubs[0].present} lượt có mặt).`
        : 'Chưa có đủ dữ liệu hoạt động CLB trong kỳ.',
      `Tổng ${sessions.length} buổi sinh hoạt và ${attendance.length} lượt điểm danh được tổng hợp.`,
    ]

    response.json({
      data: {
        generatedAt: new Date().toISOString(),
        range: { from, to },
        totals: {
          clubs: clubs.length,
          sessions: sessions.length,
          present: attendance.filter((item) => item.status === 'PRESENT').length,
          absent: attendance.filter((item) => item.status === 'ABSENT').length,
          excused: attendance.filter((item) => item.status === 'EXCUSED').length,
          attendanceRecords: attendance.length,
          uniqueParticipants: new Set(attendance.map((item) => item.user_id)).size,
          memberships: memberships.reduce((sum, row) => sum + Number(row.count), 0),
        },
        clubs: clubStats,
        topClubs,
        categories,
        monthly,
        tournaments: {
          sportsFestival: tournaments
            .filter((row) => row.kind === 'SPORTS_FESTIVAL')
            .reduce((sum, row) => sum + Number(row.count), 0),
          folkGames: tournaments
            .filter((row) => row.kind === 'FOLK_GAMES')
            .reduce((sum, row) => sum + Number(row.count), 0),
        },
        recommendation: {
          kind: recommendedKind,
          reasons: recommendationReasons,
        },
      },
    })
  })

  app.get('/api/club-activity-stats', requireAuth, statsHandler)
  app.get('/api/admin/club-activity-stats', requireAuth, requireRole('HR', 'ADMIN'), statsHandler)
}
