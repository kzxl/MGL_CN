import { apiRequest } from '@/lib/api-client'

export interface ClubActivity {
  id: string
  name: string
  category: string
  memberCount: number
  mhcMemberCount: number
  mhcEligible: boolean
  sessionCount: number
  completedSessions: number
  present: number
  absent: number
  excused: number
  attendanceRecords: number
  attendanceRate: number
  uniqueParticipants: number
  activityScore: number
}

export interface ClubActivityStats {
  generatedAt: string
  range: { from: string; to: string }
  totals: {
    clubs: number
    sessions: number
    present: number
    absent: number
    excused: number
    attendanceRecords: number
    uniqueParticipants: number
    memberships: number
  }
  clubs: ClubActivity[]
  topClubs: ClubActivity[]
  categories: Array<{
    category: string
    clubCount: number
    sessionCount: number
    present: number
    score: number
  }>
  monthly: Array<{ month: string; sessions: number; present: number }>
  tournaments: { sportsFestival: number; folkGames: number }
  recommendation: {
    kind: 'SPORTS_FESTIVAL' | 'FOLK_GAMES'
    reasons: string[]
  }
}

export async function getClubActivityStats(from: string, to: string): Promise<ClubActivityStats> {
  const query = new URLSearchParams({ from, to })
  const response = await apiRequest<{ data: ClubActivityStats }>(
    `/club-activity-stats?${query.toString()}`,
  )
  return response.data
}
