import { randomUUID } from 'node:crypto'

import type { AppDatabase } from './data-store.js'

export const CLUB_APPROVAL_CATEGORIES = [
  'SPORT',
  'LEARNING',
  'ART',
  'LIFESTYLE',
  'VOLUNTEER',
] as const

export type ClubApprovalCategory = (typeof CLUB_APPROVAL_CATEGORIES)[number]

export interface ClubApprovalPayload {
  name: string
  purpose: string
  activities: string
  expectedMembers: number
  category: ClubApprovalCategory
  proposerUserId: string | null
}

export interface ClubApprovalRow extends Record<string, unknown> {
  id: string
  type: string
  title: string
  requester: string
  detail: string
  status: string
  payload?: string | null
  created_club_id?: string | null
  club_provisioned?: number
}

function isCategory(value: unknown): value is ClubApprovalCategory {
  return (
    typeof value === 'string' && (CLUB_APPROVAL_CATEGORIES as readonly string[]).includes(value)
  )
}

function legacyDetail(detail: string): {
  expectedMembers: number
  purpose: string
  activities: string
} {
  const parts = detail
    .split('·')
    .map((part) => part.trim())
    .filter(Boolean)
  const memberCount = parts[0]?.match(/(\d+)\s+thành viên/i)
  return {
    expectedMembers: memberCount ? Number(memberCount[1]) : 5,
    purpose: parts[1] ?? detail.trim(),
    activities: parts.slice(2).join(' · '),
  }
}

function parsePayload(raw: string | null | undefined, row: ClubApprovalRow): ClubApprovalPayload {
  if (raw) {
    try {
      const value = JSON.parse(raw) as Partial<ClubApprovalPayload>
      return {
        name: typeof value.name === 'string' && value.name.trim() ? value.name.trim() : row.title,
        purpose: typeof value.purpose === 'string' ? value.purpose.trim() : '',
        activities: typeof value.activities === 'string' ? value.activities.trim() : '',
        expectedMembers:
          typeof value.expectedMembers === 'number' && Number.isFinite(value.expectedMembers)
            ? Math.max(1, Math.floor(value.expectedMembers))
            : 5,
        category: isCategory(value.category) ? value.category : 'LIFESTYLE',
        proposerUserId:
          typeof value.proposerUserId === 'string' && value.proposerUserId
            ? value.proposerUserId
            : null,
      }
    } catch {
      // Yêu cầu cũ có thể chưa có payload JSON; đọc từ phần detail bên dưới.
    }
  }
  const legacy = legacyDetail(row.detail)
  return {
    name: row.title,
    purpose: legacy.purpose,
    activities: legacy.activities,
    expectedMembers: legacy.expectedMembers,
    category: 'LIFESTYLE',
    proposerUserId: null,
  }
}

function clubIdForApproval(approvalId: string): string {
  return `club-${approvalId.replace(/^approval-/, '')}`
}

async function resolveProposerUserId(
  database: AppDatabase,
  row: ClubApprovalRow,
  payload: ClubApprovalPayload,
): Promise<string | null> {
  if (payload.proposerUserId) {
    const explicit = await database.get<{ id: string }>('SELECT id FROM users WHERE id=?', [
      payload.proposerUserId,
    ])
    if (explicit) return explicit.id
  }
  const matches = await database.all<{ id: string }>(
    'SELECT id FROM users WHERE full_name=? LIMIT 2',
    [row.requester],
  )
  return matches.length === 1 ? (matches[0]?.id ?? null) : null
}

/**
 * Tạo CLB từ yêu cầu thành lập đã duyệt. Idempotent theo payload/created_club_id
 * để reload hoặc khởi động lại server không sinh CLB trùng.
 */
export async function provisionClubFromApproval(
  database: AppDatabase,
  row: ClubApprovalRow,
): Promise<string | null> {
  if (row.type !== 'CLUB' || row.status !== 'APPROVED') return null
  const existingId =
    typeof row.created_club_id === 'string' && row.created_club_id.trim()
      ? row.created_club_id.trim()
      : null
  if (existingId) return existingId

  const clubId = clubIdForApproval(row.id)
  const existing = await database.get<{ id: string }>('SELECT id FROM clubs WHERE id=?', [clubId])
  if (existing) {
    await database.run('UPDATE approvals SET created_club_id=?,club_provisioned=1 WHERE id=?', [
      clubId,
      row.id,
    ])
    return clubId
  }

  const payload = parsePayload(row.payload, row)
  const proposerUserId = await resolveProposerUserId(database, row, payload)
  const storedPayload: ClubApprovalPayload = { ...payload, proposerUserId }
  const description = [
    payload.purpose,
    payload.activities ? `Hoạt động: ${payload.activities}` : '',
  ]
    .filter(Boolean)
    .join(' ')
    .slice(0, 500)
  const leaderName = row.requester || 'Chưa phân công'
  const memberCount = Math.max(1, payload.expectedMembers)
  const inserted = await database.run(
    `INSERT INTO clubs
       (id,name,category,description,leader_name,member_count,status,mhc_eligible,leader_user_id)
     VALUES (?,?,?,?,?,?,?,?,?)
     ON CONFLICT (id) DO NOTHING`,
    [
      clubId,
      payload.name,
      payload.category,
      description || payload.name,
      leaderName,
      memberCount,
      'ACTIVE',
      payload.category === 'SPORT' ? 1 : 0,
      proposerUserId,
    ],
  )

  if (inserted.changes > 0 && proposerUserId) {
    const membership = await database.get(
      'SELECT club_id FROM club_memberships WHERE club_id=? AND user_id=?',
      [clubId, proposerUserId],
    )
    if (!membership)
      await database.run(
        'INSERT INTO club_memberships (club_id,user_id,joined_at,source) VALUES (?,?,?,?)',
        [clubId, proposerUserId, new Date().toISOString(), 'APPROVAL'],
      )
    const user = await database.get<{ roles: string }>('SELECT roles FROM users WHERE id=?', [
      proposerUserId,
    ])
    if (user) {
      const roles = JSON.parse(user.roles) as string[]
      if (!roles.includes('CLUB_LEADER'))
        await database.run('UPDATE users SET roles=? WHERE id=?', [
          JSON.stringify([...roles, 'CLUB_LEADER']),
          proposerUserId,
        ])
    }
    await database.run(
      'INSERT INTO audit_logs (id,actor_id,action,entity_type,entity_id,detail,created_at) VALUES (?,?,?,?,?,?,?)',
      [
        `audit-${randomUUID()}`,
        proposerUserId,
        'CLUB_CREATED_FROM_APPROVAL',
        'club',
        clubId,
        JSON.stringify({ approvalId: row.id, name: payload.name }),
        new Date().toISOString(),
      ],
    )
  }

  await database.run(
    'UPDATE approvals SET payload=?,created_club_id=?,club_provisioned=1 WHERE id=?',
    [JSON.stringify(storedPayload), clubId, row.id],
  )
  return clubId
}

/** Khôi phục CLB cho các yêu cầu đã duyệt trước khi có luồng tạo CLB tự động. */
export async function ensureApprovedClubs(database: AppDatabase): Promise<void> {
  const rows = await database.all<ClubApprovalRow>(
    `SELECT * FROM approvals
     WHERE type='CLUB' AND status='APPROVED'
       AND (
         (created_club_id IS NULL AND COALESCE(club_provisioned, 0) = 0)
         OR (TRIM(created_club_id) = '')
       )`,
  )
  for (const row of rows) {
    try {
      await database.transaction((transaction) => provisionClubFromApproval(transaction, row))
    } catch (error) {
      console.error(
        `Không thể khôi phục CLB cho yêu cầu ${row.id}:`,
        error instanceof Error ? error.message : error,
      )
    }
  }
}
