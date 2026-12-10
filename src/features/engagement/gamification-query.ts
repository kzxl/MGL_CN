import { useQuery } from '@tanstack/react-query'

import { apiRequest, isApiMode } from '@/lib/api-client'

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

export interface GamificationRuleMeta {
  actionType: string
  label: string
  points: number
  note: string
}

export interface UserGamificationSummary {
  userId: string
  totalPoints: number
  rank: GamificationRank
  badges: GamificationBadgeItem[]
  unlockedBadgeCount: number
  history: PointLedgerItem[]
  rules: GamificationRuleMeta[]
}

export type LeaderboardPeriod = 'month' | 'quarter' | 'all'

export interface LeaderboardIndividual {
  rankPosition: number
  userId: string
  employeeId: string
  fullName: string
  department: string
  avatarUrl?: string
  points: number
  lifetimePoints: number
  activityCount: number
  badgeCount?: number
  rank: GamificationRank
}

export interface LeaderboardMyStanding {
  rankPosition: number | null
  totalRankedUsers: number
  points: number
  lifetimePoints: number
  pointsToNextRank: number | null
  nextPersonName: string | null
}

export interface LeaderboardClub {
  rankPosition: number
  clubId: string
  clubName: string
  category: string
  imageUrl?: string
  logoUrl?: string
  totalPoints: number
  activeMembers: number
  avgPointsPerMember: number
  activityCount: number
}

export interface GamificationLeaderboardData {
  period: LeaderboardPeriod
  since: string | null
  myStanding?: LeaderboardMyStanding
  topIndividuals: LeaderboardIndividual[]
  topClubs: LeaderboardClub[]
}

export const gamificationKeys = {
  all: ['gamification'] as const,
  me: () => ['gamification', 'me'] as const,
  user: (id: string) => ['gamification', 'user', id] as const,
  leaderboard: (period: LeaderboardPeriod, limit = 50) =>
    ['gamification', 'leaderboard', period, limit] as const,
}

export function useMyGamification(enabled = true) {
  return useQuery({
    queryKey: gamificationKeys.me(),
    queryFn: async () => {
      const res = await apiRequest<{ data: UserGamificationSummary }>('/gamification/me')
      return res.data
    },
    enabled: enabled && isApiMode(),
    staleTime: 20_000,
  })
}

export function useUserGamification(userIdOrEmployeeId?: string) {
  return useQuery({
    queryKey: gamificationKeys.user(userIdOrEmployeeId ?? ''),
    queryFn: async () => {
      const res = await apiRequest<{ data: UserGamificationSummary }>(
        `/gamification/users/${encodeURIComponent(userIdOrEmployeeId ?? '')}`,
      )
      return res.data
    },
    enabled: Boolean(userIdOrEmployeeId) && isApiMode(),
    staleTime: 20_000,
  })
}

export function useGamificationLeaderboard(period: LeaderboardPeriod = 'month', limit = 50) {
  return useQuery({
    queryKey: gamificationKeys.leaderboard(period, limit),
    queryFn: async () => {
      const res = await apiRequest<{ data: GamificationLeaderboardData }>(
        `/gamification/leaderboard?period=${period}&limit=${limit}`,
      )
      return res.data
    },
    enabled: isApiMode(),
    staleTime: 30_000,
  })
}
