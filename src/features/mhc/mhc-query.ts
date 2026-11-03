import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { clubKeys } from '@/features/clubs/club-query'
import { useAuth } from '@/features/auth/AuthContext'
import { isApiMode } from '@/lib/api-client'
import type { MhcMe, MhcTrainingLogInput } from './mhc-types'
import {
  assignMhcClub,
  createMhcTrainingLog,
  deleteMhcTrainingLog,
  getClubSessions,
  getMhcMe,
  getMhcMeetings,
  getMhcTrainingLogs,
  getMockClubSessions,
  getMockMhcMe,
  getMockMhcMeetings,
  getMockMhcTrainingLogs,
  reportMhcAbsence,
  reportMhcMeetingAbsence,
} from './mhc-service'

export const mhcKeys = {
  all: ['mhc'] as const,
  me: (employeeId: string) => ['mhc', 'me', employeeId] as const,
  // Key chứa employeeId: tránh dùng lại cache dữ liệu của tài khoản trước sau khi đổi phiên.
  sessions: (employeeId: string, from: string, to: string) =>
    ['mhc', 'sessions', employeeId, from, to] as const,
  meetings: (employeeId: string, from: string, to: string) =>
    ['mhc', 'meetings', employeeId, from, to] as const,
  trainingLogs: (employeeId: string, from: string, to: string) =>
    ['mhc', 'training-logs', employeeId, from, to] as const,
}

export function useMhcMe() {
  const { user } = useAuth()
  const employeeId = user?.employeeId ?? ''
  return useQuery({
    queryKey: mhcKeys.me(employeeId),
    queryFn: () => getMhcMe(employeeId),
    enabled: Boolean(user),
    staleTime: 30_000,
    initialData: !isApiMode() && user ? getMockMhcMe(user.employeeId) : undefined,
  })
}

export function useClubSessions(from?: string, to?: string) {
  const { user } = useAuth()
  const employeeId = user?.employeeId ?? ''
  return useQuery({
    queryKey: mhcKeys.sessions(employeeId, from ?? '', to ?? ''),
    queryFn: () => getClubSessions(employeeId, from, to),
    enabled: Boolean(user),
    staleTime: 30_000,
    initialData: !isApiMode() && user ? getMockClubSessions(user.employeeId, from, to) : undefined,
  })
}

export function useMhcMeetings(from?: string, to?: string) {
  const { user } = useAuth()
  const employeeId = user?.employeeId ?? ''
  return useQuery({
    queryKey: mhcKeys.meetings(employeeId, from ?? '', to ?? ''),
    queryFn: () => getMhcMeetings(employeeId, from, to),
    enabled: Boolean(user),
    staleTime: 30_000,
    initialData: !isApiMode() && user ? getMockMhcMeetings(user.employeeId, from, to) : undefined,
  })
}

export function useMhcTrainingLogs(from?: string, to?: string) {
  const { user } = useAuth()
  const employeeId = user?.employeeId ?? ''
  return useQuery({
    queryKey: mhcKeys.trainingLogs(employeeId, from ?? '', to ?? ''),
    queryFn: () => getMhcTrainingLogs(employeeId, from, to),
    enabled: Boolean(user),
    staleTime: 30_000,
    initialData:
      !isApiMode() && user ? getMockMhcTrainingLogs(user.employeeId, from, to) : undefined,
  })
}

export function useAssignMhcClub() {
  const { user } = useAuth()
  const employeeId = user?.employeeId ?? ''
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ clubId, reason }: { clubId: string; reason?: string }) =>
      assignMhcClub(employeeId, clubId, reason),
    onSuccess: (assignment) => {
      // Cập nhật cache ngay để guard không bounce về trang chọn CLB
      // trong lúc query /mhc/me đang refetch.
      queryClient.setQueryData<MhcMe>(mhcKeys.me(employeeId), (current) =>
        current
          ? {
              ...current,
              isMember: true,
              assignment,
              requiredSelection: false,
            }
          : current,
      )
      void queryClient.invalidateQueries({ queryKey: mhcKeys.all })
      void queryClient.invalidateQueries({ queryKey: clubKeys.all })
    },
  })
}

export function useReportMhcAbsence() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ sessionId, reason }: { sessionId: string; reason: string }) =>
      reportMhcAbsence(user?.employeeId ?? '', sessionId, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: mhcKeys.all })
    },
  })
}

export function useReportMhcMeetingAbsence() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ meetingId, reason }: { meetingId: string; reason: string }) =>
      reportMhcMeetingAbsence(user?.employeeId ?? '', meetingId, reason),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: mhcKeys.all })
    },
  })
}

export function useCreateMhcTrainingLog() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: MhcTrainingLogInput) => createMhcTrainingLog(user?.employeeId ?? '', input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: mhcKeys.all })
    },
  })
}

export function useDeleteMhcTrainingLog() {
  const { user } = useAuth()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (id: string) => deleteMhcTrainingLog(user?.employeeId ?? '', id),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: mhcKeys.all })
    },
  })
}
