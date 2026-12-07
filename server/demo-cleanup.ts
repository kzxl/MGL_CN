import type { AppDatabase } from './data-store.js'

export const DEMO_USER_IDS = [
  'user-employee',
  'user-hr',
  'user-mhc-1',
  'user-mhc-2',
  'user-mhc-3',
  'user-mhc-4',
] as const

export const DEMO_EMPLOYEE_IDS = [
  'ML-2022-084',
  'ML-HR-001',
  'MLG00033',
  'MLG00060',
  'MLG00532',
  'MLG00179',
] as const

export const DEMO_CLUB_IDS = ['cau-long-chien-binh', 'sach-tra', 'eco-run', 'bong-da'] as const

export const DEMO_EVENT_IDS = ['api-cau-long-2026', 'api-ai-workshop-2026'] as const
export const DEMO_POST_IDS = ['post-green', 'post-production'] as const
export const DEMO_APPROVAL_IDS = ['approval-club-chess', 'approval-budget'] as const
export const DEMO_APPRECIATION_IDS = ['thanks-1'] as const
export const DEMO_MEETING_IDS = [
  'meeting-mhc-2026-09-25',
  'meeting-mhc-2026-10-30',
  'meeting-mhc-2026-11-27',
] as const

export interface DemoCleanupResult {
  deleted: Record<string, number>
}

function placeholders(values: readonly string[]) {
  return values.map(() => '?').join(',')
}

/**
 * Xóa dữ liệu seed/demo khỏi database hiện tại nhưng giữ tài khoản MLG thật,
 * dữ liệu do người dùng thật tạo và cấu hình hệ thống.
 */
export async function cleanDemoData(database: AppDatabase): Promise<DemoCleanupResult> {
  const deleted: Record<string, number> = {}
  const users = [...DEMO_USER_IDS]
  const userPlaceholders = placeholders(users)
  const clubPlaceholders = placeholders(DEMO_CLUB_IDS)
  const eventPlaceholders = placeholders(DEMO_EVENT_IDS)
  const postPlaceholders = placeholders(DEMO_POST_IDS)
  const approvalPlaceholders = placeholders(DEMO_APPROVAL_IDS)
  const meetingPlaceholders = placeholders(DEMO_MEETING_IDS)
  const employeePlaceholders = placeholders(DEMO_EMPLOYEE_IDS)
  const appreciationPlaceholders = placeholders(DEMO_APPRECIATION_IDS)

  await database.transaction(async (transaction) => {
    const remove = async (label: string, sql: string, params: unknown[] = []) => {
      const result = await transaction.run(sql, params)
      deleted[label] = (deleted[label] ?? 0) + result.changes
    }

    // Gỡ tham chiếu nullable trước khi xóa tài khoản/club demo.
    await transaction.run(
      `UPDATE clubs SET leader_user_id=NULL WHERE leader_user_id IN (${userPlaceholders})`,
      users,
    )
    await transaction.run(
      `UPDATE mhc_club_assignments SET assigned_by=NULL WHERE assigned_by IN (${userPlaceholders})`,
      users,
    )
    await transaction.run(
      `UPDATE registrations SET checked_in_by=NULL WHERE checked_in_by IN (${userPlaceholders})`,
      users,
    )
    await transaction.run(
      `UPDATE mhc_members SET created_by=NULL WHERE created_by IN (${userPlaceholders})`,
      users,
    )
    await transaction.run(
      `UPDATE mhc_screening_records SET created_by=NULL WHERE created_by IN (${userPlaceholders})`,
      users,
    )
    await transaction.run(
      `UPDATE session_attendance SET recorded_by=NULL WHERE recorded_by IN (${userPlaceholders})`,
      users,
    )
    await transaction.run(
      `UPDATE mhc_meeting_attendance SET recorded_by=NULL WHERE recorded_by IN (${userPlaceholders})`,
      users,
    )

    const demoMhcMembers = `SELECT id FROM mhc_members WHERE user_id IN (${userPlaceholders})`
    const demoEvents = `SELECT id FROM events WHERE id IN (${eventPlaceholders}) OR created_by IN (${userPlaceholders})`
    const demoMeetings = `SELECT id FROM mhc_meetings WHERE id IN (${meetingPlaceholders}) OR created_by IN (${userPlaceholders})`
    const demoTournaments = `SELECT id FROM tournaments WHERE club_id IN (${clubPlaceholders}) OR created_by IN (${userPlaceholders})`

    await remove(
      'session_attendance',
      `DELETE FROM session_attendance
        WHERE session_id IN (SELECT id FROM club_sessions WHERE club_id IN (${clubPlaceholders}) OR created_by IN (${userPlaceholders}))
           OR user_id IN (${userPlaceholders})`,
      [...DEMO_CLUB_IDS, ...users, ...users],
    )
    await remove(
      'mhc_meeting_attendance',
      `DELETE FROM mhc_meeting_attendance
        WHERE meeting_id IN (${demoMeetings}) OR user_id IN (${userPlaceholders})`,
      [...DEMO_MEETING_IDS, ...users, ...users],
    )
    await remove(
      'mhc_training_logs',
      `DELETE FROM mhc_training_logs WHERE user_id IN (${userPlaceholders})`,
      users,
    )
    await remove(
      'mhc_screening_records',
      `DELETE FROM mhc_screening_records WHERE user_id IN (${userPlaceholders})`,
      users,
    )
    await remove(
      'mhc_club_assignments',
      `DELETE FROM mhc_club_assignments
        WHERE member_id IN (${demoMhcMembers}) OR club_id IN (${clubPlaceholders})`,
      [...users, ...DEMO_CLUB_IDS],
    )
    await remove(
      'mhc_members',
      `DELETE FROM mhc_members WHERE user_id IN (${userPlaceholders})`,
      users,
    )
    await remove(
      'club_sessions',
      `DELETE FROM club_sessions WHERE club_id IN (${clubPlaceholders}) OR created_by IN (${userPlaceholders})`,
      [...DEMO_CLUB_IDS, ...users],
    )
    await remove(
      'club_memberships',
      `DELETE FROM club_memberships WHERE user_id IN (${userPlaceholders}) OR club_id IN (${clubPlaceholders})`,
      [...users, ...DEMO_CLUB_IDS],
    )
    await remove(
      'community_likes',
      `DELETE FROM community_likes WHERE post_id IN (${postPlaceholders}) OR user_id IN (${userPlaceholders})`,
      [...DEMO_POST_IDS, ...users],
    )
    await remove(
      'community_comments',
      `DELETE FROM community_comments WHERE post_id IN (${postPlaceholders})`,
      [...DEMO_POST_IDS],
    )
    await remove(
      'community_posts',
      `DELETE FROM community_posts WHERE id IN (${postPlaceholders})`,
      [...DEMO_POST_IDS],
    )
    await remove(
      'notifications',
      `DELETE FROM notifications WHERE user_id IN (${userPlaceholders})`,
      users,
    )
    await remove('approvals', `DELETE FROM approvals WHERE id IN (${approvalPlaceholders})`, [
      ...DEMO_APPROVAL_IDS,
    ])
    await remove(
      'appreciations',
      `DELETE FROM appreciations WHERE id IN (${appreciationPlaceholders}) OR to_employee_id IN (${employeePlaceholders})`,
      [...DEMO_APPRECIATION_IDS, ...DEMO_EMPLOYEE_IDS],
    )
    await remove(
      'registrations',
      `DELETE FROM registrations WHERE event_id IN (${demoEvents}) OR user_id IN (${userPlaceholders})`,
      [...DEMO_EVENT_IDS, ...users, ...users],
    )
    await remove(
      'events',
      `DELETE FROM events WHERE id IN (${eventPlaceholders}) OR created_by IN (${userPlaceholders})`,
      [...DEMO_EVENT_IDS, ...users],
    )

    const demoTournamentSports = `SELECT id FROM tournament_sports WHERE tournament_id IN (${demoTournaments})`
    const demoTournamentParticipants = `SELECT id FROM tournament_participants WHERE sport_id IN (${demoTournamentSports})`
    await remove(
      'tournament_team_members',
      `DELETE FROM tournament_team_members WHERE participant_id IN (${demoTournamentParticipants})`,
      [...DEMO_CLUB_IDS, ...users],
    )
    await remove(
      'tournament_matches',
      `DELETE FROM tournament_matches WHERE sport_id IN (${demoTournamentSports})`,
      [...DEMO_CLUB_IDS, ...users],
    )
    await remove(
      'tournament_participants',
      `DELETE FROM tournament_participants WHERE sport_id IN (${demoTournamentSports})`,
      [...DEMO_CLUB_IDS, ...users],
    )
    await remove(
      'tournament_sports',
      `DELETE FROM tournament_sports WHERE tournament_id IN (${demoTournaments})`,
      [...DEMO_CLUB_IDS, ...users],
    )
    await remove(
      'tournaments',
      `DELETE FROM tournaments WHERE club_id IN (${clubPlaceholders}) OR created_by IN (${userPlaceholders})`,
      [...DEMO_CLUB_IDS, ...users],
    )

    await remove(
      'mhc_meetings',
      `DELETE FROM mhc_meetings WHERE id IN (${meetingPlaceholders}) OR created_by IN (${userPlaceholders})`,
      [...DEMO_MEETING_IDS, ...users],
    )
    await remove('clubs', `DELETE FROM clubs WHERE id IN (${clubPlaceholders})`, [...DEMO_CLUB_IDS])
    await remove(
      'audit_logs',
      `DELETE FROM audit_logs WHERE actor_id IN (${userPlaceholders})`,
      users,
    )
    await remove(
      'refresh_sessions',
      `DELETE FROM refresh_sessions WHERE user_id IN (${userPlaceholders})`,
      users,
    )
    await remove(
      'mlg_sessions',
      `DELETE FROM mlg_sessions WHERE user_id IN (${userPlaceholders})`,
      users,
    )
    await remove(
      'sso_login_codes',
      `DELETE FROM sso_login_codes WHERE user_id IN (${userPlaceholders})`,
      users,
    )
    await remove(
      'mlg_sync_map',
      `DELETE FROM mlg_sync_map WHERE local_id IN (${employeePlaceholders})`,
      [...DEMO_EMPLOYEE_IDS],
    )
    await remove('users', `DELETE FROM users WHERE id IN (${userPlaceholders})`, users)
  })

  return { deleted }
}
