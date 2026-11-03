import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useAuth } from '@/features/auth/AuthContext'
import { isApiMode } from '@/lib/api-client'
import { mhcKeys } from '@/features/mhc/mhc-query'
import type {
  MhcAttendanceInput,
  MhcAttendanceStatus,
  MhcImportResult,
  MhcMeetingInput,
  MhcMeetingUpdateInput,
  MhcMemberInput,
  MhcMemberUpdateInput,
  MhcSessionInput,
  MhcSessionUpdateInput,
} from '@/features/mhc/mhc-types'
import {
  createMhcMeeting,
  createMhcMember,
  createMhcSession,
  deleteMhcMeeting,
  getAdminMhcMeetings,
  getAdminMhcTrainingLogs,
  getMhcAbsences,
  getMhcAudit,
  getMhcMeetingAttendance,
  getMhcMembers,
  getMhcReport,
  getMhcSessionAttendance,
  getMhcSessions,
  getMockAdminMhcMeetings,
  getMockAdminMhcTrainingLogs,
  getMockMhcAbsences,
  getMockMhcAudit,
  getMockMhcMeetingAttendance,
  getMockMhcMembers,
  getMockMhcReport,
  getMockMhcSessionAttendance,
  getMockMhcSessions,
  importMhcRows,
  markMhcAttendance,
  markMhcMeetingAttendance,
  syncMhcMembersFromMlg,
  updateMhcAttendance,
  updateMhcMeeting,
  updateMhcMember,
  updateMhcSession,
  type MhcAbsenceFilters,
  type MhcMeetingFilters,
  type MhcMemberFilters,
  type MhcSessionFilters,
  type MhcTrainingLogFilters,
} from './mhc-admin-service'

export const adminMhcKeys = {
  all: ['admin', 'mhc'] as const,
  members: (filters: MhcMemberFilters) => ['admin', 'mhc', 'members', filters] as const,
  sessions: (filters: MhcSessionFilters) => ['admin', 'mhc', 'sessions', filters] as const,
  sessionAttendance: (sessionId: string) =>
    ['admin', 'mhc', 'session-attendance', sessionId] as const,
  absences: (filters: MhcAbsenceFilters) => ['admin', 'mhc', 'absences', filters] as const,
  meetings: (filters: MhcMeetingFilters) => ['admin', 'mhc', 'meetings', filters] as const,
  meetingAttendance: (meetingId: string) =>
    ['admin', 'mhc', 'meeting-attendance', meetingId] as const,
  trainingLogs: (filters: MhcTrainingLogFilters) =>
    ['admin', 'mhc', 'training-logs', filters] as const,
  report: (year: number) => ['admin', 'mhc', 'report', year] as const,
  audit: () => ['admin', 'mhc', 'audit'] as const,
}

function useRoles() {
  const { user } = useAuth()
  return user?.roles ?? []
}

export function useAdminMhcMembers(filters: MhcMemberFilters) {
  const roles = useRoles()
  return useQuery({
    queryKey: adminMhcKeys.members(filters),
    queryFn: () => getMhcMembers(filters, roles),
    staleTime: 15_000,
    initialData: !isApiMode() ? getMockMhcMembers(filters, roles) : undefined,
  })
}

export function useCreateMhcMember() {
  const roles = useRoles()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: MhcMemberInput) => createMhcMember(input, roles),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminMhcKeys.all })
      void queryClient.invalidateQueries({ queryKey: mhcKeys.all })
    },
  })
}

export function useUpdateMhcMember() {
  const roles = useRoles()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ memberId, input }: { memberId: string; input: MhcMemberUpdateInput }) =>
      updateMhcMember(memberId, input, roles),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminMhcKeys.all })
      void queryClient.invalidateQueries({ queryKey: mhcKeys.all })
    },
  })
}

export function useAdminMhcSessions(filters: MhcSessionFilters) {
  return useQuery({
    queryKey: adminMhcKeys.sessions(filters),
    queryFn: () => getMhcSessions(filters),
    staleTime: 15_000,
    initialData: !isApiMode() ? getMockMhcSessions(filters) : undefined,
  })
}

export function useCreateMhcSession() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: MhcSessionInput) => createMhcSession(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminMhcKeys.all })
      void queryClient.invalidateQueries({ queryKey: mhcKeys.all })
    },
  })
}

export function useUpdateMhcSession() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ sessionId, input }: { sessionId: string; input: MhcSessionUpdateInput }) =>
      updateMhcSession(sessionId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminMhcKeys.all })
      void queryClient.invalidateQueries({ queryKey: mhcKeys.all })
    },
  })
}

export function useAdminMhcSessionAttendance(sessionId: string | null) {
  const roles = useRoles()
  return useQuery({
    queryKey: adminMhcKeys.sessionAttendance(sessionId ?? ''),
    queryFn: () => getMhcSessionAttendance(sessionId ?? '', roles),
    enabled: Boolean(sessionId),
    initialData:
      !isApiMode() && sessionId ? getMockMhcSessionAttendance(sessionId, roles) : undefined,
  })
}

export function useMarkMhcAttendance(sessionId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: MhcAttendanceInput) => markMhcAttendance(sessionId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminMhcKeys.all })
    },
  })
}

export function useUpdateMhcAttendance() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      attendanceId,
      status,
      reason,
    }: {
      attendanceId: string
      status: MhcAttendanceStatus
      reason?: string
    }) => updateMhcAttendance(attendanceId, { status, reason }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminMhcKeys.all })
    },
  })
}

export function useAdminMhcMeetings(filters: MhcMeetingFilters) {
  return useQuery({
    queryKey: adminMhcKeys.meetings(filters),
    queryFn: () => getAdminMhcMeetings(filters),
    staleTime: 15_000,
    initialData: !isApiMode() ? getMockAdminMhcMeetings(filters) : undefined,
  })
}

export function useCreateMhcMeeting() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: MhcMeetingInput) => createMhcMeeting(input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminMhcKeys.all })
      void queryClient.invalidateQueries({ queryKey: mhcKeys.all })
    },
  })
}

export function useUpdateMhcMeeting() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({ meetingId, input }: { meetingId: string; input: MhcMeetingUpdateInput }) =>
      updateMhcMeeting(meetingId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminMhcKeys.all })
      void queryClient.invalidateQueries({ queryKey: mhcKeys.all })
    },
  })
}

export function useDeleteMhcMeeting() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (meetingId: string) => deleteMhcMeeting(meetingId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminMhcKeys.all })
      void queryClient.invalidateQueries({ queryKey: mhcKeys.all })
    },
  })
}

export function useAdminMhcMeetingAttendance(meetingId: string | null) {
  const roles = useRoles()
  return useQuery({
    queryKey: adminMhcKeys.meetingAttendance(meetingId ?? ''),
    queryFn: () => getMhcMeetingAttendance(meetingId ?? '', roles),
    enabled: Boolean(meetingId),
    initialData:
      !isApiMode() && meetingId ? getMockMhcMeetingAttendance(meetingId, roles) : undefined,
  })
}

export function useMarkMhcMeetingAttendance(meetingId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: MhcAttendanceInput) => markMhcMeetingAttendance(meetingId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminMhcKeys.all })
      void queryClient.invalidateQueries({ queryKey: mhcKeys.all })
    },
  })
}

export function useAdminMhcTrainingLogs(filters: MhcTrainingLogFilters) {
  return useQuery({
    queryKey: adminMhcKeys.trainingLogs(filters),
    queryFn: () => getAdminMhcTrainingLogs(filters),
    staleTime: 15_000,
    initialData: !isApiMode() ? getMockAdminMhcTrainingLogs(filters) : undefined,
  })
}

export function useAdminMhcAbsences(filters: MhcAbsenceFilters) {
  const roles = useRoles()
  return useQuery({
    queryKey: adminMhcKeys.absences(filters),
    queryFn: () => getMhcAbsences(filters, roles),
    staleTime: 15_000,
    initialData: !isApiMode() ? getMockMhcAbsences(filters, roles) : undefined,
  })
}

export function useAdminMhcReport(year: number) {
  const roles = useRoles()
  return useQuery({
    queryKey: adminMhcKeys.report(year),
    queryFn: () => getMhcReport(year, roles),
    staleTime: 30_000,
    initialData: !isApiMode() ? getMockMhcReport(year, roles) : undefined,
  })
}

export function useAdminMhcAudit() {
  const roles = useRoles()
  return useQuery({
    queryKey: adminMhcKeys.audit(),
    queryFn: () => getMhcAudit(roles),
    staleTime: 30_000,
    initialData: !isApiMode() ? getMockMhcAudit() : undefined,
  })
}

export function useImportMhcRows() {
  const roles = useRoles()
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (rows: MhcMemberInput[]): Promise<MhcImportResult> => importMhcRows(rows, roles),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminMhcKeys.all })
      void queryClient.invalidateQueries({ queryKey: mhcKeys.all })
    },
  })
}

export function useSyncMhcMembersFromMlg() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: () => syncMhcMembersFromMlg(),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: adminMhcKeys.all })
      void queryClient.invalidateQueries({ queryKey: mhcKeys.all })
    },
  })
}
