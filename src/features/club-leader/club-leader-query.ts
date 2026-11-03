import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useAuth } from '@/features/auth/AuthContext'
import { isApiMode } from '@/lib/api-client'
import type {
  LeaderAttendanceInput,
  LeaderSessionInput,
  LeaderSessionUpdateInput,
} from './club-leader-types'
import {
  createMyClubSession,
  getMyClubAttendance,
  getMyClubMembers,
  getMyClubSessions,
  getMyClubs,
  markMyClubAttendance,
  updateMyClubSession,
} from './club-leader-service'

export const clubLeaderKeys = {
  all: ['club-leader'] as const,
  clubs: () => ['club-leader', 'clubs'] as const,
  sessions: (clubId: string, from: string, to: string) =>
    ['club-leader', 'sessions', clubId, from, to] as const,
  members: (clubId: string) => ['club-leader', 'members', clubId] as const,
  attendance: (clubId: string, sessionId: string) =>
    ['club-leader', 'attendance', clubId, sessionId] as const,
}

export function useMyClubs() {
  const { user } = useAuth()
  return useQuery({
    queryKey: clubLeaderKeys.clubs(),
    queryFn: getMyClubs,
    enabled: Boolean(user) && isApiMode(),
    staleTime: 30_000,
  })
}

export function useMyClubSessions(clubId: string, from?: string, to?: string) {
  return useQuery({
    queryKey: clubLeaderKeys.sessions(clubId, from ?? '', to ?? ''),
    queryFn: () => getMyClubSessions(clubId, from, to),
    enabled: Boolean(clubId) && isApiMode(),
    staleTime: 15_000,
  })
}

export function useMyClubMembers(clubId: string) {
  return useQuery({
    queryKey: clubLeaderKeys.members(clubId),
    queryFn: () => getMyClubMembers(clubId),
    enabled: Boolean(clubId) && isApiMode(),
    staleTime: 30_000,
  })
}

export function useMyClubAttendance(clubId: string, sessionId: string | null) {
  return useQuery({
    queryKey: clubLeaderKeys.attendance(clubId, sessionId ?? ''),
    queryFn: () => getMyClubAttendance(clubId, sessionId ?? ''),
    enabled: Boolean(clubId && sessionId) && isApiMode(),
  })
}

export function useCreateMyClubSession(clubId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: LeaderSessionInput) => createMyClubSession(clubId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: clubLeaderKeys.all })
    },
  })
}

export function useUpdateMyClubSession(clubId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ sessionId, input }: { sessionId: string; input: LeaderSessionUpdateInput }) =>
      updateMyClubSession(clubId, sessionId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: clubLeaderKeys.all })
    },
  })
}

export function useMarkMyClubAttendance(clubId: string, sessionId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: LeaderAttendanceInput) => markMyClubAttendance(clubId, sessionId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: clubLeaderKeys.all })
    },
  })
}
