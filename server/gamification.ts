import { randomUUID } from 'node:crypto'
import type express from 'express'
import { z } from 'zod'

import type { AppDatabase } from './data-store.js'
import { notifyUsers } from './notifications-helper.js'

export interface GamificationRank {
  level: number
  title: string
  emoji: string
  minPoints: number
  nextLevelPoints: number | null
  progressPercent: number
  pointsToNext: number
}

export interface GamificationBadgeItem {
  key: string
  name: string
  emoji: string
  description: string
  unlocked: boolean
  progress: number
  target: number
  tier: string | null
  unlockedAt: string | null
  isRoleBadge?: boolean
}

export interface PointLedgerItem {
  id: string
  points: number
  actionType: string
  sourceCategory: string
  title: string
  referenceId: string
  clubId: string | null
  status: 'CONFIRMED' | 'REVOKED'
  revokedReason: string | null
  createdAt: string
}

export interface UserGamificationSummary {
  userId: string
  totalPoints: number
  rank: GamificationRank
  badges: GamificationBadgeItem[]
  unlockedBadgeCount: number
  history: PointLedgerItem[]
  rules: Array<{
    actionType: string
    label: string
    points: number
    note: string
  }>
}

export const POINT_RULES = {
  EVENT_CHECKIN: 25,
  CLUB_SESSION_ATTEND: 10,
  CLUB_JOIN: 10,
  COMMUNITY_POST: 10,
  COMMUNITY_POST_POPULAR: 5,
  APPRECIATION_RECEIVED: 10,
  APPRECIATION_SENT: 3,
  TOURNAMENT_JOIN: 20,
} as const

export const POINT_RULES_META = [
  {
    actionType: 'EVENT_CHECKIN',
    label: 'Check-in sự kiện công ty',
    points: POINT_RULES.EVENT_CHECKIN,
    note: 'Chỉ cộng khi check-in hợp lệ',
  },
  {
    actionType: 'CLUB_SESSION_ATTEND',
    label: 'Điểm danh sinh hoạt CLB / MHC',
    points: POINT_RULES.CLUB_SESSION_ATTEND,
    note: 'CLB công khai hoặc Hội MHC',
  },
  {
    actionType: 'CLUB_JOIN',
    label: 'Gia nhập CLB công khai',
    points: POINT_RULES.CLUB_JOIN,
    note: 'Tối đa 3 CLB tính điểm',
  },
  {
    actionType: 'COMMUNITY_POST',
    label: 'Đăng bài Cộng đồng / CLB công khai',
    points: POINT_RULES.COMMUNITY_POST,
    note: 'Tối đa 3 bài/tuần (+5đ khi ≥ 5 tương tác)',
  },
  {
    actionType: 'APPRECIATION_RECEIVED',
    label: 'Nhận lời cảm ơn đồng nghiệp',
    points: POINT_RULES.APPRECIATION_RECEIVED,
    note: 'Ghi nhận văn hóa Mỹ Lan',
  },
  {
    actionType: 'APPRECIATION_SENT',
    label: 'Gửi lời cảm ơn đồng nghiệp',
    points: POINT_RULES.APPRECIATION_SENT,
    note: 'Tối đa 5 lần/tháng',
  },
  {
    actionType: 'TOURNAMENT_JOIN',
    label: 'Tham gia Giải đấu nội bộ',
    points: POINT_RULES.TOURNAMENT_JOIN,
    note: 'Giải công ty hoặc CLB công khai',
  },
]

const RANK_TIERS = [
  { level: 1, min: 0, title: 'Người mới kết nối', emoji: '🌱' },
  { level: 2, min: 100, title: 'Đồng hành tích cực', emoji: '🤝' },
  { level: 3, min: 250, title: 'Ngọn lửa gắn kết', emoji: '🔥' },
  { level: 4, min: 500, title: 'Đại sứ văn hóa Mỹ Lan', emoji: '⭐' },
  { level: 5, min: 1000, title: 'Huyền thoại Mỹ Lan', emoji: '👑' },
] as const

export function computeGamificationRank(totalPoints: number): GamificationRank {
  const safe = Math.max(0, Math.floor(totalPoints))
  let current: (typeof RANK_TIERS)[number] = RANK_TIERS[0]
  let next: (typeof RANK_TIERS)[number] | null = RANK_TIERS[1]
  for (let i = 0; i < RANK_TIERS.length; i += 1) {
    if (safe >= RANK_TIERS[i].min) {
      current = RANK_TIERS[i]
      next = RANK_TIERS[i + 1] ?? null
    }
  }
  if (!next) {
    return {
      level: current.level,
      title: current.title,
      emoji: current.emoji,
      minPoints: current.min,
      nextLevelPoints: null,
      progressPercent: 100,
      pointsToNext: 0,
    }
  }
  const span = next.min - current.min
  const gained = safe - current.min
  const progressPercent = Math.min(100, Math.max(0, Math.round((gained / span) * 100)))
  return {
    level: current.level,
    title: current.title,
    emoji: current.emoji,
    minPoints: current.min,
    nextLevelPoints: next.min,
    progressPercent,
    pointsToNext: Math.max(0, next.min - safe),
  }
}

export async function ensureGamificationTables(database: AppDatabase): Promise<void> {
  const statements = [
    `CREATE TABLE IF NOT EXISTS gamification_point_ledger (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      points INTEGER NOT NULL,
      action_type TEXT NOT NULL,
      source_category TEXT NOT NULL,
      title TEXT NOT NULL,
      reference_id TEXT NOT NULL,
      club_id TEXT,
      club_visibility_at_event TEXT,
      idempotency_key TEXT NOT NULL UNIQUE,
      status TEXT NOT NULL DEFAULT 'CONFIRMED',
      revoked_reason TEXT,
      created_at TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_gpl_user_status ON gamification_point_ledger(user_id, status, created_at)`,
    `CREATE INDEX IF NOT EXISTS idx_gpl_club_status ON gamification_point_ledger(club_id, status, created_at)`,
    `CREATE TABLE IF NOT EXISTS club_visibility_history (
      id TEXT PRIMARY KEY,
      club_id TEXT NOT NULL,
      previous_visibility TEXT NOT NULL,
      new_visibility TEXT NOT NULL,
      changed_by TEXT NOT NULL,
      changed_at TEXT NOT NULL
    )`,
    `CREATE INDEX IF NOT EXISTS idx_cvh_club ON club_visibility_history(club_id, changed_at)`,
    `CREATE TABLE IF NOT EXISTS user_badges (
      id TEXT PRIMARY KEY,
      user_id TEXT NOT NULL,
      badge_key TEXT NOT NULL,
      tier TEXT,
      unlocked_at TEXT NOT NULL,
      evidence_json TEXT,
      UNIQUE(user_id, badge_key)
    )`,
    `CREATE INDEX IF NOT EXISTS idx_ub_user ON user_badges(user_id)`,
  ]
  for (const sql of statements) {
    await database.run(sql)
  }
}

export async function recordClubVisibilityChange(
  database: AppDatabase,
  clubId: string,
  previousVisibility: 'PUBLIC' | 'PRIVATE',
  newVisibility: 'PUBLIC' | 'PRIVATE',
  changedBy: string,
): Promise<void> {
  if (previousVisibility === newVisibility) return
  await database.run(
    `INSERT INTO club_visibility_history (id, club_id, previous_visibility, new_visibility, changed_by, changed_at)
     VALUES (?, ?, ?, ?, ?, ?)`,
    [
      `cvh-${randomUUID()}`,
      clubId,
      previousVisibility,
      newVisibility,
      changedBy,
      new Date().toISOString(),
    ],
  )
}

async function getClubVisibilityNow(
  database: AppDatabase,
  clubId: string | null | undefined,
): Promise<'PUBLIC' | 'PRIVATE' | null> {
  if (!clubId) return null
  const club = await database.get<{ visibility: string | null }>(
    'SELECT visibility FROM clubs WHERE id=?',
    [clubId],
  )
  if (!club) return null
  return (club.visibility ?? 'PUBLIC') === 'PRIVATE' ? 'PRIVATE' : 'PUBLIC'
}

export interface AwardPointsParams {
  userId: string
  points: number
  actionType: string
  sourceCategory: 'EVENT' | 'CLUB' | 'COMMUNITY' | 'APPRECIATION' | 'TOURNAMENT' | 'SYSTEM'
  title: string
  referenceId: string
  idempotencyKey: string
  clubId?: string | null
  /** Nếu truyền sẵn (ví dụ khi đã kiểm tra), vẫn tôn trọng quy tắc PRIVATE = không cộng. */
  clubVisibilityAtEvent?: 'PUBLIC' | 'PRIVATE' | null
  createdAt?: string
  skipBadgeSync?: boolean
}

/**
 * Trung tâm cộng điểm duy nhất của toàn hệ thống.
 * - Kiểm tra quyền riêng tư CLB tại thời điểm phát sinh (PRIVATE → từ chối cộng điểm).
 * - Đảm bảo idempotency tuyệt đối qua `idempotency_key` UNIQUE.
 */
export async function awardGamificationPoints(
  database: AppDatabase,
  params: AwardPointsParams,
): Promise<{ awarded: boolean; reason?: string }> {
  if (!params.userId || params.points === 0) return { awarded: false, reason: 'INVALID_INPUT' }

  let visibility: 'PUBLIC' | 'PRIVATE' | null = params.clubVisibilityAtEvent ?? null
  if (params.clubId && visibility === null) {
    visibility = await getClubVisibilityNow(database, params.clubId)
  }
  if (visibility === 'PRIVATE') {
    return { awarded: false, reason: 'PRIVATE_CLUB_EXCLUDED' }
  }

  const existing = await database.get<{ id: string }>(
    'SELECT id FROM gamification_point_ledger WHERE idempotency_key=?',
    [params.idempotencyKey],
  )
  if (existing) return { awarded: false, reason: 'DUPLICATE_IDEMPOTENCY' }

  const createdAt = params.createdAt ?? new Date().toISOString()
  await database.run(
    `INSERT INTO gamification_point_ledger
       (id, user_id, points, action_type, source_category, title, reference_id, club_id, club_visibility_at_event, idempotency_key, status, created_at)
     VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'CONFIRMED', ?)`,
    [
      `gpl-${randomUUID()}`,
      params.userId,
      params.points,
      params.actionType,
      params.sourceCategory,
      params.title,
      params.referenceId,
      params.clubId ?? null,
      visibility,
      params.idempotencyKey,
      createdAt,
    ],
  )

  if (!params.skipBadgeSync) {
    await syncUserBadges(database, params.userId, true).catch(() => {})
  }
  return { awarded: true }
}

/** Thu hồi điểm theo reference_id (khi bài viết bị xóa / vi phạm). */
export async function revokeGamificationPointsByReference(
  database: AppDatabase,
  referenceId: string,
  reason: string,
): Promise<void> {
  await database.run(
    `UPDATE gamification_point_ledger
     SET status='REVOKED', revoked_reason=?
     WHERE reference_id=? AND status='CONFIRMED'`,
    [reason, referenceId],
  )
}

/** Ghi nhận điểm khi đăng bài Cộng đồng (chống spam: tối đa 3 bài/7 ngày; CLB riêng tư = 0đ). */
export async function recordCommunityPostPoints(
  database: AppDatabase,
  input: {
    userId: string
    postId: string
    title: string
    clubId: string | null
    clubName: string | null
    createdAt?: string
    skipBadgeSync?: boolean
  },
): Promise<void> {
  const visibility = await getClubVisibilityNow(database, input.clubId)
  if (visibility === 'PRIVATE') return

  const refDate = input.createdAt ? new Date(input.createdAt) : new Date()
  const weekAgo = new Date(refDate.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString()
  const recentCount = await database.get<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM gamification_point_ledger
     WHERE user_id=? AND action_type='COMMUNITY_POST' AND status='CONFIRMED' AND created_at>=?`,
    [input.userId, weekAgo],
  )
  if ((recentCount?.cnt ?? 0) >= 3) return

  await awardGamificationPoints(database, {
    userId: input.userId,
    points: POINT_RULES.COMMUNITY_POST,
    actionType: 'COMMUNITY_POST',
    sourceCategory: input.clubId ? 'CLUB' : 'COMMUNITY',
    title: input.clubName
      ? `Đăng bài trong CLB ${input.clubName}: ${input.title.slice(0, 60)}`
      : `Đăng bài Cộng đồng: ${input.title.slice(0, 60)}`,
    referenceId: input.postId,
    clubId: input.clubId,
    clubVisibilityAtEvent: visibility,
    idempotencyKey: `post:${input.postId}`,
    createdAt: input.createdAt,
    skipBadgeSync: input.skipBadgeSync,
  })
}

/** Thưởng +5đ khi bài viết công khai đạt ≥ 5 lượt tương tác từ đồng nghiệp khác. */
export async function recordCommunityPostPopularBonus(
  database: AppDatabase,
  postId: string,
): Promise<void> {
  const post = await database.get<{
    id: string
    author_user_id: string | null
    title: string
    club_id: string | null
    club_name: string | null
  }>('SELECT id, author_user_id, title, club_id, club_name FROM community_posts WHERE id=?', [
    postId,
  ])
  if (!post?.author_user_id) return

  const visibility = await getClubVisibilityNow(database, post.club_id)
  if (visibility === 'PRIVATE') return

  const reactions = await database.get<{ cnt: number }>(
    'SELECT COUNT(DISTINCT user_id) AS cnt FROM community_likes WHERE post_id=? AND user_id != ?',
    [postId, post.author_user_id],
  )
  if ((reactions?.cnt ?? 0) < 5) return

  await awardGamificationPoints(database, {
    userId: post.author_user_id,
    points: POINT_RULES.COMMUNITY_POST_POPULAR,
    actionType: 'COMMUNITY_POST_POPULAR',
    sourceCategory: post.club_id ? 'CLUB' : 'COMMUNITY',
    title: `Bài viết nổi bật (≥ 5 tương tác): ${post.title.slice(0, 60)}`,
    referenceId: post.id,
    clubId: post.club_id,
    clubVisibilityAtEvent: visibility,
    idempotencyKey: `post_popular:${post.id}`,
  })
}

/** Ghi nhận điểm khi gia nhập CLB công khai (tối đa 3 CLB tính điểm/người). */
export async function recordClubJoinPoints(
  database: AppDatabase,
  input: {
    userId: string
    clubId: string
    clubName: string
    createdAt?: string
    skipBadgeSync?: boolean
  },
): Promise<void> {
  const visibility = await getClubVisibilityNow(database, input.clubId)
  if (visibility === 'PRIVATE') return

  const joinedScored = await database.get<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM gamification_point_ledger
     WHERE user_id=? AND action_type='CLUB_JOIN' AND status='CONFIRMED'`,
    [input.userId],
  )
  if ((joinedScored?.cnt ?? 0) >= 3) return

  await awardGamificationPoints(database, {
    userId: input.userId,
    points: POINT_RULES.CLUB_JOIN,
    actionType: 'CLUB_JOIN',
    sourceCategory: 'CLUB',
    title: `Gia nhập CLB ${input.clubName}`,
    referenceId: input.clubId,
    clubId: input.clubId,
    clubVisibilityAtEvent: visibility,
    idempotencyKey: `club_join:${input.clubId}:${input.userId}`,
    createdAt: input.createdAt,
    skipBadgeSync: input.skipBadgeSync,
  })
}

/** Ghi nhận điểm khi check-in sự kiện thành công (chỉ cộng 1 lần/sự kiện). */
export async function recordEventCheckinPoints(
  database: AppDatabase,
  input: {
    userId: string
    eventId: string
    eventTitle: string
    createdAt?: string
    skipBadgeSync?: boolean
  },
): Promise<void> {
  await awardGamificationPoints(database, {
    userId: input.userId,
    points: POINT_RULES.EVENT_CHECKIN,
    actionType: 'EVENT_CHECKIN',
    sourceCategory: 'EVENT',
    title: `Check-in sự kiện: ${input.eventTitle}`,
    referenceId: input.eventId,
    idempotencyKey: `event_checkin:${input.eventId}:${input.userId}`,
    createdAt: input.createdAt,
    skipBadgeSync: input.skipBadgeSync,
  })
}

/** Ghi nhận điểm khi được điểm danh CÓ MẶT ở buổi sinh hoạt CLB công khai hoặc Hội MHC. */
export async function recordClubSessionAttendancePoints(
  database: AppDatabase,
  input: {
    userId: string
    sessionId: string
    clubId: string
    clubName: string
    sessionTitle: string
    mhcRequired: boolean
    createdAt?: string
    skipBadgeSync?: boolean
  },
): Promise<void> {
  const visibility = await getClubVisibilityNow(database, input.clubId)
  if (visibility === 'PRIVATE' && !input.mhcRequired) return

  await awardGamificationPoints(database, {
    userId: input.userId,
    points: POINT_RULES.CLUB_SESSION_ATTEND,
    actionType: 'CLUB_SESSION_ATTEND',
    sourceCategory: 'CLUB',
    title: `Điểm danh có mặt: ${input.sessionTitle} (${input.clubName})`,
    referenceId: input.sessionId,
    clubId: visibility === 'PRIVATE' ? null : input.clubId,
    clubVisibilityAtEvent: visibility === 'PRIVATE' ? null : visibility,
    idempotencyKey: `club_session:${input.sessionId}:${input.userId}`,
    createdAt: input.createdAt,
    skipBadgeSync: input.skipBadgeSync,
  })
}

/**
 * Ghi nhận điểm khi gửi & nhận lời cảm ơn.
 * Chống farm cặp đôi: giữa cùng 1 cặp (người gửi → người nhận) chỉ tính điểm tối đa 1 lần / 7 ngày.
 * Người gửi được cộng +3đ tối đa 5 lần / tháng.
 */
export async function recordAppreciationPoints(
  database: AppDatabase,
  input: {
    appreciationId: string
    senderUserId: string
    senderName: string
    recipientUserId: string
    recipientName: string
    createdAt?: string
    skipBadgeSync?: boolean
  },
): Promise<void> {
  if (input.senderUserId === input.recipientUserId) return

  const refDate = input.createdAt ? new Date(input.createdAt) : new Date()
  const sevenDaysAgo = new Date(refDate.getTime() - 7 * 24 * 60 * 60 * 1000).toISOString()

  // Kiểm tra cặp đôi (sender → recipient) trong 7 ngày gần nhất
  const pairDuplicate = await database.get<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM gamification_point_ledger
     WHERE user_id=? AND action_type='APPRECIATION_RECEIVED' AND status='CONFIRMED'
       AND title LIKE ? AND created_at>=?`,
    [input.recipientUserId, `%${input.senderName}%`, sevenDaysAgo],
  )
  if ((pairDuplicate?.cnt ?? 0) > 0) return

  // Cộng +10đ cho người nhận
  await awardGamificationPoints(database, {
    userId: input.recipientUserId,
    points: POINT_RULES.APPRECIATION_RECEIVED,
    actionType: 'APPRECIATION_RECEIVED',
    sourceCategory: 'APPRECIATION',
    title: `Nhận lời cảm ơn từ ${input.senderName}`,
    referenceId: input.appreciationId,
    idempotencyKey: `appreciation_recv:${input.appreciationId}`,
    createdAt: input.createdAt,
    skipBadgeSync: input.skipBadgeSync,
  })

  // Cộng +3đ cho người gửi (tối đa 5 lần / tháng)
  const monthStart = new Date(refDate.getFullYear(), refDate.getMonth(), 1).toISOString()
  const sentThisMonth = await database.get<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM gamification_point_ledger
     WHERE user_id=? AND action_type='APPRECIATION_SENT' AND status='CONFIRMED' AND created_at>=?`,
    [input.senderUserId, monthStart],
  )
  if ((sentThisMonth?.cnt ?? 0) < 5) {
    await awardGamificationPoints(database, {
      userId: input.senderUserId,
      points: POINT_RULES.APPRECIATION_SENT,
      actionType: 'APPRECIATION_SENT',
      sourceCategory: 'APPRECIATION',
      title: `Gửi lời cảm ơn đến ${input.recipientName}`,
      referenceId: input.appreciationId,
      idempotencyKey: `appreciation_sent:${input.appreciationId}`,
      createdAt: input.createdAt,
      skipBadgeSync: input.skipBadgeSync,
    })
  }
}

/** Ghi nhận điểm tham gia Giải đấu nội bộ (chỉ giải công ty hoặc CLB công khai). */
export async function recordTournamentJoinPoints(
  database: AppDatabase,
  input: {
    userId: string
    tournamentId: string
    tournamentName: string
    clubId: string | null
    createdAt?: string
    skipBadgeSync?: boolean
  },
): Promise<void> {
  const visibility = await getClubVisibilityNow(database, input.clubId)
  if (visibility === 'PRIVATE') return

  await awardGamificationPoints(database, {
    userId: input.userId,
    points: POINT_RULES.TOURNAMENT_JOIN,
    actionType: 'TOURNAMENT_JOIN',
    sourceCategory: 'TOURNAMENT',
    title: `Tham gia giải đấu: ${input.tournamentName}`,
    referenceId: input.tournamentId,
    clubId: input.clubId,
    clubVisibilityAtEvent: visibility,
    idempotencyKey: `tournament_join:${input.tournamentId}:${input.userId}`,
    createdAt: input.createdAt,
    skipBadgeSync: input.skipBadgeSync,
  })
}

/** Tính & đồng bộ 8 Huy hiệu thành tích cho 1 nhân viên; tự thông báo khi mở khóa huy hiệu mới. */
export async function syncUserBadges(
  database: AppDatabase,
  userId: string,
  sendNotification = false,
): Promise<GamificationBadgeItem[]> {
  const user = await database.get<{
    id: string
    employee_id: string
    full_name: string
    avatar_url: string | null
    cover_url: string | null
    onboarding_data: string | null
  }>(
    'SELECT id, employee_id, full_name, avatar_url, cover_url, onboarding_data FROM users WHERE id=?',
    [userId],
  )
  if (!user) return []

  // 1. Bài viết hợp lệ (công khai / CLB công khai — dựa trên ledger CONFIRMED hoặc bài công khai)
  const postsRow = await database.get<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM community_posts p
     LEFT JOIN clubs c ON c.id = p.club_id
     WHERE p.author_user_id=?
       AND (p.club_id IS NULL OR COALESCE(c.visibility, 'PUBLIC') = 'PUBLIC')`,
    [userId],
  )
  const publicPostsCount = postsRow?.cnt ?? 0

  // 2. Nhận cảm ơn hợp lệ
  const recvRow = await database.get<{ cnt: number }>(
    'SELECT COUNT(*) AS cnt FROM appreciations WHERE to_employee_id=?',
    [user.employee_id],
  )
  const receivedThanksCount = recvRow?.cnt ?? 0

  // 3. Gửi cảm ơn hợp lệ
  const sentRow = await database.get<{ cnt: number }>(
    'SELECT COUNT(*) AS cnt FROM appreciations WHERE from_name=?',
    [user.full_name],
  )
  const sentThanksCount = sentRow?.cnt ?? 0

  // 4. Điểm danh sinh hoạt CLB công khai hoặc Hội MHC
  const sessionRow = await database.get<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM session_attendance sa
     JOIN club_sessions cs ON cs.id = sa.session_id
     LEFT JOIN clubs c ON c.id = cs.club_id
     WHERE sa.user_id=? AND sa.status='PRESENT'
       AND (cs.mhc_required = 1 OR COALESCE(c.visibility, 'PUBLIC') = 'PUBLIC')`,
    [userId],
  )
  const presentSessionsCount = sessionRow?.cnt ?? 0

  // 5. Check-in sự kiện công ty hợp lệ
  const eventRow = await database.get<{ cnt: number }>(
    "SELECT COUNT(*) AS cnt FROM registrations WHERE user_id=? AND status='CHECKED_IN'",
    [userId],
  )
  const checkedInEventsCount = eventRow?.cnt ?? 0

  // 6. Chức vụ Trưởng / Phó CLB (huy hiệu chức vụ — cập nhật động theo hiện trạng)
  const leaderRow = await database.get<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM clubs c
     WHERE c.status='ACTIVE' AND (
       c.leader_user_id=? OR EXISTS (
         SELECT 1 FROM club_memberships cm
         WHERE cm.club_id=c.id AND cm.user_id=? AND cm.club_role IN ('LEADER', 'DEPUTY')
       )
     )`,
    [userId, userId],
  )
  const isClubOfficer = (leaderRow?.cnt ?? 0) > 0

  // 7. Tham gia / Đạt giải giải đấu nội bộ
  const tourneyRow = await database.get<{ cnt: number }>(
    `SELECT COUNT(DISTINCT ts.tournament_id) AS cnt
     FROM tournament_participants tp
     JOIN tournament_sports ts ON ts.id = tp.sport_id
     JOIN tournaments t ON t.id = ts.tournament_id
     LEFT JOIN clubs c ON c.id = t.club_id
     LEFT JOIN tournament_team_members ttm ON ttm.participant_id = tp.id
     WHERE (tp.user_id=? OR tp.captain_user_id=? OR ttm.user_id=?)
       AND tp.status != 'CANCELLED'
       AND (t.club_id IS NULL OR COALESCE(c.visibility, 'PUBLIC') = 'PUBLIC')`,
    [userId, userId, userId],
  )
  const tournamentCount = tourneyRow?.cnt ?? 0

  // 8. Hoàn thiện hồ sơ + gia nhập >= 1 CLB (độc lập quyền riêng tư CLB)
  let hasInterests = false
  if (user.onboarding_data) {
    try {
      const parsed = JSON.parse(user.onboarding_data) as { interests?: unknown }
      hasInterests = Array.isArray(parsed.interests) && parsed.interests.length > 0
    } catch {
      hasInterests = false
    }
  }
  const anyClubRow = await database.get<{ cnt: number }>(
    `SELECT COUNT(*) AS cnt FROM clubs c
     WHERE c.status='ACTIVE' AND (
       c.leader_user_id=? OR EXISTS (SELECT 1 FROM club_memberships cm WHERE cm.club_id=c.id AND cm.user_id=?)
     )`,
    [userId, userId],
  )
  const pioneerSteps =
    (user.avatar_url ? 1 : 0) +
    (user.cover_url ? 1 : 0) +
    (hasInterests ? 1 : 0) +
    ((anyClubRow?.cnt ?? 0) > 0 ? 1 : 0)

  const existingBadges = await database.all<{
    badge_key: string
    tier: string | null
    unlocked_at: string
  }>('SELECT badge_key, tier, unlocked_at FROM user_badges WHERE user_id=?', [userId])
  const badgeMap = new Map(existingBadges.map((b) => [b.badge_key, b]))

  const definitions: Array<{
    key: string
    name: string
    emoji: string
    description: string
    progress: number
    target: number
    tier: string | null
    isRoleBadge?: boolean
  }> = [
    {
      key: 'STORYTELLER',
      name: 'Người kể chuyện',
      emoji: '📸',
      description: 'Đăng ít nhất 3 bài viết hợp lệ trong Cộng đồng hoặc CLB công khai.',
      progress: Math.min(publicPostsCount, 3),
      target: 3,
      tier: publicPostsCount >= 3 ? 'UNLOCKED' : null,
    },
    {
      key: 'FIRE_STARTER',
      name: 'Người truyền lửa',
      emoji: '❤️',
      description: 'Nhận ít nhất 5 lượt cảm ơn hợp lệ từ đồng nghiệp.',
      progress: Math.min(receivedThanksCount, 5),
      target: 5,
      tier: receivedThanksCount >= 5 ? 'UNLOCKED' : null,
    },
    {
      key: 'KIND_SOUL',
      name: 'Tâm hồn tử tế',
      emoji: '🫶',
      description: 'Gửi ít nhất 5 lượt cảm ơn hợp lệ cho đồng nghiệp.',
      progress: Math.min(sentThanksCount, 5),
      target: 5,
      tier: sentThanksCount >= 5 ? 'UNLOCKED' : null,
    },
    {
      key: 'CONSISTENT_WARRIOR',
      name: 'Chiến binh bền bỉ',
      emoji: '🏃',
      description: 'Tham gia ít nhất 5 buổi sinh hoạt CLB công khai hoặc Hội MHC được xác nhận.',
      progress: Math.min(presentSessionsCount, 5),
      target: 5,
      tier: presentSessionsCount >= 5 ? 'UNLOCKED' : null,
    },
    {
      key: 'FAMILIAR_FACE',
      name: 'Gương mặt thân quen',
      emoji: '🎟️',
      description: 'Check-in ít nhất 3 sự kiện công ty hợp lệ.',
      progress: Math.min(checkedInEventsCount, 3),
      target: 3,
      tier: checkedInEventsCount >= 3 ? 'UNLOCKED' : null,
    },
    {
      key: 'COMMUNITY_LEADER',
      name: 'Thủ lĩnh cộng đồng',
      emoji: '🛡️',
      description: 'Đang giữ chức vụ Trưởng hoặc Phó CLB được hệ thống xác nhận.',
      progress: isClubOfficer ? 1 : 0,
      target: 1,
      tier: isClubOfficer ? 'ACTIVE_ROLE' : null,
      isRoleBadge: true,
    },
    {
      key: 'CHAMPION',
      name: 'Nhà vô địch',
      emoji: '🏆',
      description: 'Tham gia giải đấu nội bộ được xác nhận hoặc đạt thành tích Nhất, Nhì, Ba.',
      progress: Math.min(tournamentCount, 1),
      target: 1,
      tier: tournamentCount >= 1 ? 'PARTICIPANT' : null,
    },
    {
      key: 'MYLAN_PIONEER',
      name: 'Tiên phong Mỹ Lan',
      emoji: '🌟',
      description: 'Hoàn thiện hồ sơ (ảnh đại diện, ảnh bìa, sở thích) và gia nhập ít nhất 1 CLB.',
      progress: pioneerSteps,
      target: 4,
      tier: pioneerSteps >= 4 ? 'UNLOCKED' : null,
    },
  ]

  const result: GamificationBadgeItem[] = []
  const nowIso = new Date().toISOString()

  for (const def of definitions) {
    const earnedNow = def.progress >= def.target
    const stored = badgeMap.get(def.key)

    if (def.isRoleBadge) {
      // Huy hiệu chức vụ: tự động cấp khi bổ nhiệm và gỡ khi kết thúc nhiệm kỳ
      if (earnedNow && !stored) {
        await database.run(
          `INSERT OR IGNORE INTO user_badges (id, user_id, badge_key, tier, unlocked_at, evidence_json)
           VALUES (?, ?, ?, ?, ?, ?)`,
          [
            `ub-${randomUUID()}`,
            userId,
            def.key,
            def.tier,
            nowIso,
            JSON.stringify({ progress: def.progress, target: def.target }),
          ],
        )
        if (sendNotification) {
          await notifyUsers(database, [userId], {
            category: 'COMMUNITY',
            title: `Mở khóa huy hiệu ${def.emoji} ${def.name}`,
            description: def.description,
            href: '/profile?points=1',
            actionLabel: 'Xem huy hiệu',
          }).catch(() => {})
        }
      } else if (!earnedNow && stored) {
        await database.run('DELETE FROM user_badges WHERE user_id=? AND badge_key=?', [
          userId,
          def.key,
        ])
      }
      result.push({
        key: def.key,
        name: def.name,
        emoji: def.emoji,
        description: def.description,
        unlocked: earnedNow,
        progress: def.progress,
        target: def.target,
        tier: earnedNow ? def.tier : null,
        unlockedAt: earnedNow ? (stored?.unlocked_at ?? nowIso) : null,
        isRoleBadge: true,
      })
      continue
    }

    if (earnedNow && !stored) {
      await database.run(
        `INSERT OR IGNORE INTO user_badges (id, user_id, badge_key, tier, unlocked_at, evidence_json)
         VALUES (?, ?, ?, ?, ?, ?)`,
        [
          `ub-${randomUUID()}`,
          userId,
          def.key,
          def.tier,
          nowIso,
          JSON.stringify({ progress: def.progress, target: def.target }),
        ],
      )
      if (sendNotification) {
        await notifyUsers(database, [userId], {
          category: 'COMMUNITY',
          title: `Mở khóa huy hiệu ${def.emoji} ${def.name}`,
          description: def.description,
          href: '/profile?points=1',
          actionLabel: 'Xem hồ sơ',
        }).catch(() => {})
      }
    }

    const isUnlocked = earnedNow || Boolean(stored)
    result.push({
      key: def.key,
      name: def.name,
      emoji: def.emoji,
      description: def.description,
      unlocked: isUnlocked,
      progress: isUnlocked ? def.target : def.progress,
      target: def.target,
      tier: isUnlocked ? (stored?.tier ?? def.tier) : null,
      unlockedAt: isUnlocked ? (stored?.unlocked_at ?? nowIso) : null,
    })
  }

  return result
}

/** Tổng hợp đầy đủ Điểm, Cấp độ, 8 Huy hiệu và Lịch sử điểm cho 1 nhân viên. */
export async function getUserGamificationSummary(
  database: AppDatabase,
  userId: string,
): Promise<UserGamificationSummary> {
  const sumRow = await database.get<{ total: number }>(
    `SELECT COALESCE(SUM(points), 0) AS total
     FROM gamification_point_ledger
     WHERE user_id=? AND status='CONFIRMED'`,
    [userId],
  )
  const totalPoints = Math.max(0, Number(sumRow?.total ?? 0))
  const rank = computeGamificationRank(totalPoints)
  const badges = await syncUserBadges(database, userId, false)

  const historyRows = await database.all<{
    id: string
    points: number
    action_type: string
    source_category: string
    title: string
    reference_id: string
    club_id: string | null
    status: string
    revoked_reason: string | null
    created_at: string
  }>(
    `SELECT id, points, action_type, source_category, title, reference_id, club_id, status, revoked_reason, created_at
     FROM gamification_point_ledger
     WHERE user_id=?
     ORDER BY created_at DESC
     LIMIT 60`,
    [userId],
  )

  return {
    userId,
    totalPoints,
    rank,
    badges,
    unlockedBadgeCount: badges.filter((b) => b.unlocked).length,
    history: historyRows.map((row) => ({
      id: row.id,
      points: Number(row.points),
      actionType: row.action_type,
      sourceCategory: row.source_category,
      title: row.title,
      referenceId: row.reference_id,
      clubId: row.club_id,
      status: row.status === 'REVOKED' ? 'REVOKED' : 'CONFIRMED',
      revokedReason: row.revoked_reason,
      createdAt: row.created_at,
    })),
    rules: POINT_RULES_META,
  }
}

/** Đồng bộ một lần (idempotent) các hoạt động thật đã tồn tại trước khi bật Gamification. */
export async function backfillExistingGamification(database: AppDatabase): Promise<void> {
  // 1. Bài viết công khai / CLB công khai
  const posts = await database.all<{
    id: string
    author_user_id: string | null
    title: string
    club_id: string | null
    club_name: string | null
    created_at: string
  }>(
    `SELECT p.id, p.author_user_id, p.title, p.club_id, p.club_name, p.created_at
     FROM community_posts p
     LEFT JOIN clubs c ON c.id = p.club_id
     WHERE p.author_user_id IS NOT NULL
       AND (p.club_id IS NULL OR COALESCE(c.visibility, 'PUBLIC') = 'PUBLIC')
     ORDER BY p.created_at ASC`,
  )
  for (const post of posts) {
    if (!post.author_user_id) continue
    await recordCommunityPostPoints(database, {
      userId: post.author_user_id,
      postId: post.id,
      title: post.title,
      clubId: post.club_id,
      clubName: post.club_name,
      createdAt: post.created_at,
      skipBadgeSync: true,
    })
  }

  // 2. Gia nhập CLB công khai
  const memberships = await database.all<{
    user_id: string
    club_id: string
    club_name: string
    joined_at: string
  }>(
    `SELECT cm.user_id, cm.club_id, c.name AS club_name, cm.joined_at
     FROM club_memberships cm
     JOIN clubs c ON c.id = cm.club_id
     WHERE c.status='ACTIVE' AND COALESCE(c.visibility, 'PUBLIC') = 'PUBLIC'
     ORDER BY cm.joined_at ASC`,
  )
  for (const m of memberships) {
    await recordClubJoinPoints(database, {
      userId: m.user_id,
      clubId: m.club_id,
      clubName: m.club_name,
      createdAt: m.joined_at,
      skipBadgeSync: true,
    })
  }

  // 3. Check-in sự kiện hợp lệ
  const checkins = await database.all<{
    user_id: string
    event_id: string
    event_title: string
    checked_in_at: string | null
    registered_at: string
  }>(
    `SELECT r.user_id, r.event_id, e.title AS event_title, r.checked_in_at, r.registered_at
     FROM registrations r
     JOIN events e ON e.id = r.event_id
     WHERE r.status='CHECKED_IN'`,
  )
  for (const ch of checkins) {
    await recordEventCheckinPoints(database, {
      userId: ch.user_id,
      eventId: ch.event_id,
      eventTitle: ch.event_title,
      createdAt: ch.checked_in_at ?? ch.registered_at,
      skipBadgeSync: true,
    })
  }

  // 4. Điểm danh sinh hoạt CLB công khai / MHC
  const attendances = await database.all<{
    user_id: string
    session_id: string
    club_id: string
    club_name: string
    session_title: string
    mhc_required: number
    recorded_at: string
  }>(
    `SELECT sa.user_id, sa.session_id, cs.club_id, c.name AS club_name, cs.title AS session_title, cs.mhc_required, sa.recorded_at
     FROM session_attendance sa
     JOIN club_sessions cs ON cs.id = sa.session_id
     JOIN clubs c ON c.id = cs.club_id
     WHERE sa.status='PRESENT' AND (cs.mhc_required = 1 OR COALESCE(c.visibility, 'PUBLIC') = 'PUBLIC')`,
  )
  for (const a of attendances) {
    await recordClubSessionAttendancePoints(database, {
      userId: a.user_id,
      sessionId: a.session_id,
      clubId: a.club_id,
      clubName: a.club_name,
      sessionTitle: a.session_title,
      mhcRequired: Boolean(a.mhc_required),
      createdAt: a.recorded_at,
      skipBadgeSync: true,
    })
  }
}

export function registerGamificationRoutes(
  app: express.Express,
  database: AppDatabase,
  deps: {
    requireAuth: express.RequestHandler
    requireRole: (...roles: string[]) => express.RequestHandler
    getAuth: (req: express.Request) => { id: string; roles: string[] }
  },
): void {
  const { requireAuth, requireRole, getAuth } = deps

  app.get('/api/gamification/me', requireAuth, async (request, response) => {
    const auth = getAuth(request)
    const summary = await getUserGamificationSummary(database, auth.id)
    return response.json({ data: summary })
  })

  app.get('/api/gamification/users/:userIdOrEmployeeId', requireAuth, async (request, response) => {
    const key = String(request.params.userIdOrEmployeeId)
    const target = await database.get<{ id: string }>(
      'SELECT id FROM users WHERE id=? OR LOWER(employee_id)=LOWER(?) LIMIT 1',
      [key, key],
    )
    if (!target) return response.status(404).json({ error: 'USER_NOT_FOUND' })
    const summary = await getUserGamificationSummary(database, target.id)
    return response.json({ data: summary })
  })

  app.get('/api/gamification/leaderboard', requireAuth, async (request, response) => {
    const auth = getAuth(request)
    const periodParam = String(request.query.period ?? 'month').toLowerCase()
    const period: 'month' | 'quarter' | 'all' =
      periodParam === 'quarter' || periodParam === 'all' ? periodParam : 'month'
    const rawLimit = Number(request.query.limit ?? 50)
    const limit = Number.isFinite(rawLimit) ? Math.min(100, Math.max(5, Math.floor(rawLimit))) : 50

    const now = new Date()
    let sinceIso: string | null = null
    if (period === 'month') {
      sinceIso = new Date(now.getFullYear(), now.getMonth(), 1).toISOString()
    } else if (period === 'quarter') {
      const qStartMonth = Math.floor(now.getMonth() / 3) * 3
      sinceIso = new Date(now.getFullYear(), qStartMonth, 1).toISOString()
    }

    // Toàn bộ người có điểm hợp lệ trong kỳ (để tính chính xác thứ hạng cá nhân + trả về Top N)
    const allUserRows = await database.all<{
      user_id: string
      employee_id: string
      full_name: string
      department: string
      avatar_url: string | null
      period_points: number
      lifetime_points: number
      activity_count: number
      badge_count: number
    }>(
      `SELECT
         u.id AS user_id,
         u.employee_id,
         u.full_name,
         u.department,
         u.avatar_url,
         COALESCE(SUM(CASE WHEN g.status='CONFIRMED' AND COALESCE(g.club_visibility_at_event, 'PUBLIC') != 'PRIVATE' ${sinceIso ? 'AND g.created_at >= ?' : ''} THEN g.points ELSE 0 END), 0) AS period_points,
         COALESCE(SUM(CASE WHEN g.status='CONFIRMED' AND COALESCE(g.club_visibility_at_event, 'PUBLIC') != 'PRIVATE' THEN g.points ELSE 0 END), 0) AS lifetime_points,
         SUM(CASE WHEN g.status='CONFIRMED' AND COALESCE(g.club_visibility_at_event, 'PUBLIC') != 'PRIVATE' ${sinceIso ? 'AND g.created_at >= ?' : ''} THEN 1 ELSE 0 END) AS activity_count,
         (SELECT COUNT(*) FROM user_badges ub WHERE ub.user_id = u.id) AS badge_count
       FROM gamification_point_ledger g
       JOIN users u ON u.id = g.user_id
       GROUP BY u.id
       HAVING period_points > 0
       ORDER BY period_points DESC, lifetime_points DESC, u.full_name ASC`,
      sinceIso ? [sinceIso, sinceIso] : [],
    )

    const myIndex = allUserRows.findIndex((r) => r.user_id === auth.id)
    const myRow = myIndex >= 0 ? allUserRows[myIndex] : null
    const aboveRow = myIndex > 0 ? allUserRows[myIndex - 1] : null
    const myStanding = {
      rankPosition: myIndex >= 0 ? myIndex + 1 : null,
      totalRankedUsers: allUserRows.length,
      points: myRow ? Number(myRow.period_points) : 0,
      lifetimePoints: myRow ? Number(myRow.lifetime_points) : 0,
      pointsToNextRank:
        myRow && aboveRow ? Math.max(1, Number(aboveRow.period_points) - Number(myRow.period_points) + 1) : null,
      nextPersonName: aboveRow ? aboveRow.full_name : null,
    }

    const userRows = allUserRows.slice(0, limit)

    // Top CLB Công khai (hiển thị cả Tổng điểm & Điểm TB / thành viên hoạt động cho công bằng)
    const clubRows = await database.all<{
      club_id: string
      club_name: string
      category: string
      image_url: string | null
      logo_url: string | null
      total_points: number
      active_members: number
      activity_count: number
    }>(
      `SELECT
         c.id AS club_id,
         c.name AS club_name,
         c.category,
         c.image_url,
         c.logo_url,
         COALESCE(SUM(g.points), 0) AS total_points,
         COUNT(DISTINCT g.user_id) AS active_members,
         COUNT(g.id) AS activity_count
       FROM clubs c
       LEFT JOIN gamification_point_ledger g
         ON g.club_id = c.id
        AND g.status = 'CONFIRMED'
        AND COALESCE(g.club_visibility_at_event, 'PUBLIC') = 'PUBLIC'
        ${sinceIso ? 'AND g.created_at >= ?' : ''}
       WHERE c.status = 'ACTIVE' AND COALESCE(c.visibility, 'PUBLIC') = 'PUBLIC'
       GROUP BY c.id
       HAVING total_points > 0
       ORDER BY (CAST(total_points AS REAL) / MAX(active_members, 1)) DESC, total_points DESC
       LIMIT ?`,
      sinceIso ? [sinceIso, limit] : [limit],
    )

    return response.json({
      data: {
        period,
        since: sinceIso,
        myStanding,
        topIndividuals: userRows.map((row, idx) => ({
          rankPosition: idx + 1,
          userId: row.user_id,
          employeeId: row.employee_id,
          fullName: row.full_name,
          department: row.department,
          avatarUrl: row.avatar_url ?? undefined,
          points: Number(row.period_points),
          lifetimePoints: Number(row.lifetime_points),
          activityCount: Number(row.activity_count),
          badgeCount: Number(row.badge_count ?? 0),
          rank: computeGamificationRank(Number(row.lifetime_points)),
        })),
        topClubs: clubRows.map((row, idx) => {
          const totalPoints = Number(row.total_points)
          const activeMembers = Math.max(1, Number(row.active_members))
          return {
            rankPosition: idx + 1,
            clubId: row.club_id,
            clubName: row.club_name,
            category: row.category,
            imageUrl: row.image_url ?? undefined,
            logoUrl: row.logo_url ?? undefined,
            totalPoints,
            activeMembers: Number(row.active_members),
            avgPointsPerMember: Math.round((totalPoints / activeMembers) * 10) / 10,
            activityCount: Number(row.activity_count),
          }
        }),
      },
    })
  })

  // Admin kiểm soát chống gian lận: điều chỉnh điểm hoặc thu hồi 1 giao dịch điểm
  app.post(
    '/api/admin/gamification/adjust',
    requireAuth,
    requireRole('ADMIN'),
    async (request, response) => {
      const parsed = z
        .object({
          userId: z.string().min(1),
          points: z.number().int().min(-500).max(500),
          reason: z.string().trim().min(5).max(300),
          revokeLedgerId: z.string().optional(),
        })
        .safeParse(request.body)
      if (!parsed.success) return response.status(400).json({ error: 'VALIDATION_ERROR' })

      const admin = getAuth(request)
      if (parsed.data.revokeLedgerId) {
        await database.run(
          `UPDATE gamification_point_ledger SET status='REVOKED', revoked_reason=? WHERE id=?`,
          [parsed.data.reason, parsed.data.revokeLedgerId],
        )
      } else if (parsed.data.points !== 0) {
        await awardGamificationPoints(database, {
          userId: parsed.data.userId,
          points: parsed.data.points,
          actionType: 'ADMIN_ADJUSTMENT',
          sourceCategory: 'SYSTEM',
          title: `Điều chỉnh quản trị: ${parsed.data.reason}`,
          referenceId: `adj-${randomUUID()}`,
          idempotencyKey: `admin_adj:${admin.id}:${randomUUID()}`,
        })
      }

      const summary = await getUserGamificationSummary(database, parsed.data.userId)
      return response.json({ data: summary })
    },
  )
}
