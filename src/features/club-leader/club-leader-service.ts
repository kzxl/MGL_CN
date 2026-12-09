import { apiRequest, isApiMode } from '@/lib/api-client'
import type {
  ClubJoinRequestItem,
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

export async function deleteMyClubSession(clubId: string, sessionId: string): Promise<void> {
  requireApiMode()
  await apiRequest(`/my-clubs/${clubId}/sessions/${sessionId}`, { method: 'DELETE' })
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

export async function getMyClubJoinRequests(clubId: string): Promise<ClubJoinRequestItem[]> {
  requireApiMode()
  const response = await apiRequest<{ data: ClubJoinRequestItem[] }>(
    `/my-clubs/${clubId}/join-requests`,
  )
  return response.data
}

export async function reviewClubJoinRequest(
  clubId: string,
  requestId: string,
  input: { decision: 'APPROVE' | 'REJECT'; reviewNote?: string },
): Promise<void> {
  requireApiMode()
  await apiRequest(`/my-clubs/${clubId}/join-requests/${requestId}/review`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function updateClubMemberRole(
  clubId: string,
  userId: string,
  clubRole: 'DEPUTY' | 'MEMBER',
): Promise<void> {
  requireApiMode()
  await apiRequest(`/my-clubs/${clubId}/members/${userId}/role`, {
    method: 'PATCH',
    body: JSON.stringify({ clubRole }),
  })
}

export async function updateMyClubBranding(
  clubId: string,
  input: { imageUrl?: string | null; logoUrl?: string | null },
): Promise<LeaderClub> {
  requireApiMode()
  const response = await apiRequest<{ data: LeaderClub }>(`/my-clubs/${clubId}/branding`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
  return response.data
}

export async function updateMyClubVisibility(
  clubId: string,
  visibility: 'PUBLIC' | 'PRIVATE',
): Promise<{ id: string; visibility: 'PUBLIC' | 'PRIVATE' }> {
  requireApiMode()
  const response = await apiRequest<{ data: { id: string; visibility: 'PUBLIC' | 'PRIVATE' } }>(
    `/my-clubs/${clubId}/visibility`,
    {
      method: 'PATCH',
      body: JSON.stringify({ visibility }),
    },
  )
  return response.data
}

export async function addMyClubMember(clubId: string, userId: string): Promise<void> {
  requireApiMode()
  await apiRequest(`/my-clubs/${clubId}/members`, {
    method: 'POST',
    body: JSON.stringify({ userId }),
  })
}

export async function generateMyClubInviteLink(
  clubId: string,
): Promise<{ id: string; inviteCode: string }> {
  requireApiMode()
  const response = await apiRequest<{ data: { id: string; inviteCode: string } }>(
    `/my-clubs/${clubId}/invite-link`,
    { method: 'POST' },
  )
  return response.data
}
