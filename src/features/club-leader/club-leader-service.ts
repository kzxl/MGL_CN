import { apiRequest, isApiMode } from '@/lib/api-client'
import type {
  LeaderAttendanceInput,
  LeaderAttendanceResponse,
  LeaderClub,
  LeaderMember,
  LeaderSession,
  LeaderSessionInput,
  LeaderSessionUpdateInput,
} from './club-leader-types'

function requireApiMode() {
  if (!isApiMode()) throw new Error('Quản lý CLB chỉ khả dụng khi ứng dụng kết nối API thật.')
}

export async function getMyClubs(): Promise<{ clubs: LeaderClub[]; hasActiveClubs: boolean }> {
  requireApiMode()
  const response = await apiRequest<{
    data: LeaderClub[]
    meta?: { hasActiveClubs?: boolean }
  }>('/my-clubs')
  return {
    clubs: response.data,
    hasActiveClubs: response.meta?.hasActiveClubs ?? response.data.length > 0,
  }
}

export async function getMyClubSessions(
  clubId: string,
  from?: string,
  to?: string,
): Promise<LeaderSession[]> {
  requireApiMode()
  const params = new URLSearchParams()
  if (from) params.set('from', from)
  if (to) params.set('to', to)
  const suffix = params.toString() ? `?${params.toString()}` : ''
  const response = await apiRequest<{ data: LeaderSession[] }>(
    `/my-clubs/${clubId}/sessions${suffix}`,
  )
  return response.data
}

export async function createMyClubSession(
  clubId: string,
  input: LeaderSessionInput,
): Promise<LeaderSession> {
  requireApiMode()
  const response = await apiRequest<{ data: LeaderSession }>(`/my-clubs/${clubId}/sessions`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return response.data
}

export async function updateMyClubSession(
  clubId: string,
  sessionId: string,
  input: LeaderSessionUpdateInput,
): Promise<LeaderSession> {
  requireApiMode()
  const response = await apiRequest<{ data: LeaderSession }>(
    `/my-clubs/${clubId}/sessions/${sessionId}`,
    { method: 'PATCH', body: JSON.stringify(input) },
  )
  return response.data
}

export async function getMyClubMembers(clubId: string): Promise<LeaderMember[]> {
  requireApiMode()
  const response = await apiRequest<{ data: LeaderMember[] }>(`/my-clubs/${clubId}/members`)
  return response.data
}

export async function getMyClubAttendance(
  clubId: string,
  sessionId: string,
): Promise<LeaderAttendanceResponse> {
  requireApiMode()
  return apiRequest<LeaderAttendanceResponse>(
    `/my-clubs/${clubId}/sessions/${sessionId}/attendance`,
  )
}

export async function markMyClubAttendance(
  clubId: string,
  sessionId: string,
  input: LeaderAttendanceInput,
): Promise<void> {
  requireApiMode()
  await apiRequest(`/my-clubs/${clubId}/sessions/${sessionId}/attendance`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}
