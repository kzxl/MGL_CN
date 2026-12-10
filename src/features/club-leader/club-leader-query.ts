import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useAuth } from '@/features/auth/AuthContext'
import { isApiMode } from '@/lib/api-client'
import type {
  LeaderAttendanceInput,
  LeaderSessionInput,
  LeaderSessionUpdateInput,
} from './club-leader-types'
import {
  addMyClubMember,
  createMyClubSession,
  deleteMyClubSession,
  generateMyClubInviteLink,
  getMyClubAttendance,
  getMyClubJoinRequests,
  getMyClubMembers,
  getMyClubSessions,
  getMyClubs,
  markMyClubAttendance,
  reviewClubJoinRequest,
  updateClubMemberRole,
  updateMyClubBranding,
  updateMyClubSession,
  updateMyClubVisibility,
} from './club-leader-service'
import { clubKeys } from '@/features/clubs/club-query'

export const clubLeaderKeys = {
  all: ['club-leader'] as const,
  clubs: () => ['club-leader', 'clubs'] as const,
  sessions: (clubId: string, from: string, to: string) =>
    ['club-leader', 'sessions', clubId, from, to] as const,
  members: (clubId: string) => ['club-leader', 'members', clubId] as const,
  joinRequests: (clubId: string) => ['club-leader', 'join-requests', clubId] as const,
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
      void queryClient.invalidateQueries({ queryKey: clubKeys.details(clubId) })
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
      void queryClient.invalidateQueries({ queryKey: clubKeys.details(clubId) })
    },
  })
}

export function useDeleteMyClubSession(clubId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (sessionId: string) => deleteMyClubSession(clubId, sessionId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: clubLeaderKeys.all })
      void queryClient.invalidateQueries({ queryKey: clubKeys.details(clubId) })
    },
  })
}

export function useMarkMyClubAttendance(clubId: string, sessionId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: LeaderAttendanceInput) => markMyClubAttendance(clubId, sessionId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: clubLeaderKeys.all })
      void queryClient.invalidateQueries({ queryKey: clubKeys.details(clubId) })
    },
  })
}

export function useMyClubJoinRequests(clubId: string) {
  return useQuery({
    queryKey: clubLeaderKeys.joinRequests(clubId),
    queryFn: () => getMyClubJoinRequests(clubId),
    enabled: Boolean(clubId) && isApiMode(),
    staleTime: 15_000,
  })
}

export function useReviewClubJoinRequest(clubId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      requestId,
      decision,
      reviewNote,
    }: {
      requestId: string
      decision: 'APPROVE' | 'REJECT'
      reviewNote?: string
    }) => reviewClubJoinRequest(clubId, requestId, { decision, reviewNote }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: clubLeaderKeys.all })
      void queryClient.invalidateQueries({ queryKey: clubKeys.all })
      void queryClient.invalidateQueries({ queryKey: clubKeys.details(clubId) })
    },
  })
}

export function useUpdateClubMemberRole(clubId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ userId, clubRole }: { userId: string; clubRole: 'DEPUTY' | 'MEMBER' }) =>
      updateClubMemberRole(clubId, userId, clubRole),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: clubLeaderKeys.all })
      void queryClient.invalidateQueries({ queryKey: clubKeys.all })
      void queryClient.invalidateQueries({ queryKey: clubKeys.details(clubId) })
    },
  })
}

export function useUpdateMyClubBranding(clubId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { imageUrl?: string | null; logoUrl?: string | null }) =>
      updateMyClubBranding(clubId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: clubLeaderKeys.all })
      void queryClient.invalidateQueries({ queryKey: clubKeys.all })
      void queryClient.invalidateQueries({ queryKey: clubKeys.details(clubId) })
    },
  })
}

export function useUpdateMyClubVisibility(clubId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (visibility: 'PUBLIC' | 'PRIVATE') => updateMyClubVisibility(clubId, visibility),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: clubLeaderKeys.all })
      void queryClient.invalidateQueries({ queryKey: clubKeys.all })
      void queryClient.invalidateQueries({ queryKey: clubKeys.details(clubId) })
    },
  })
}

export function useAddMyClubMember(clubId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (userId: string) => addMyClubMember(clubId, userId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: clubLeaderKeys.all })
      void queryClient.invalidateQueries({ queryKey: clubKeys.all })
      void queryClient.invalidateQueries({ queryKey: clubKeys.details(clubId) })
    },
  })
}

export function useGenerateMyClubInviteLink(clubId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => generateMyClubInviteLink(clubId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: clubLeaderKeys.all })
    },
  })
}
