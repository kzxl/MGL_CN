import { apiRequest } from '@/lib/api-client'
import type { AdminSettings, ApprovalItem, ApprovalStatus } from './admin-storage'

interface ApiApproval {
  id: string
  type: ApprovalItem['type']
  title: string
  requester: string
  detail: string
  created_at: string
  status: ApprovalStatus
  created_club_id?: string | null
  payload?: string | null
  reviewed_by?: string | null
  reviewed_at?: string | null
  review_note?: string | null
}
interface ApiSettings {
  email_notifications: number
  approval_digest: number
  automatic_checkin: number
  require_two_approvers: number
  portal_name?: string
  support_email?: string
  helpdesk_phone?: string
  timezone?: string
}
export async function getApiApprovals(): Promise<ApprovalItem[]> {
  const response = await apiRequest<{ data: ApiApproval[] }>('/admin/approvals')
  return response.data.map((item) => ({
    id: item.id,
    type: item.type,
    title: item.title,
    requester: item.requester,
    detail: item.detail,
    createdAt: item.created_at,
    status: item.status,
    ...(item.created_club_id ? { createdClubId: item.created_club_id } : {}),
    payload: item.payload,
    reviewedBy: item.reviewed_by,
    reviewedAt: item.reviewed_at,
    reviewNote: item.review_note,
  }))
}
export async function updateApiApproval(
  id: string,
  status: ApprovalStatus,
  note?: string,
): Promise<void> {
  await apiRequest(`/admin/approvals/${id}`, {
    method: 'PATCH',
    body: JSON.stringify({ status, note }),
  })
}
export async function getApiSettings(): Promise<AdminSettings> {
  const { data } = await apiRequest<{ data: ApiSettings }>('/admin/settings')
  return {
    emailNotifications: Boolean(data.email_notifications),
    approvalDigest: Boolean(data.approval_digest),
    automaticCheckin: Boolean(data.automatic_checkin),
    requireTwoApprovers: Boolean(data.require_two_approvers),
    portalName: data.portal_name || 'Mỹ Lan Connect',
    supportEmail: data.support_email || 'vanhoa@mylan.vn',
    helpdeskPhone: data.helpdesk_phone || '8888',
    timezone: data.timezone || 'GMT+7 · Asia/Ho_Chi_Minh',
  }
}
export async function saveApiSettings(settings: AdminSettings): Promise<void> {
  await apiRequest('/admin/settings', { method: 'PUT', body: JSON.stringify(settings) })
}
export interface ApiAdminEvent {
  id: string
  title: string
  category: string
  start_at: string
  end_at: string
  location: string
  capacity: number
  registered_count: number
  description: string
  status: 'DRAFT' | 'PUBLISHED'
  image_url?: string | null
  created_by: string
  created_at: string
}
export interface ApiEventInput {
  title: string
  category: string
  startAt: string
  endAt: string
  location: string
  capacity: number
  description: string
  status: 'DRAFT' | 'PUBLISHED'
  imageUrl?: string | null
}
export async function getApiAdminEvents(): Promise<ApiAdminEvent[]> {
  const response = await apiRequest<{ data: ApiAdminEvent[] }>('/admin/events')
  return response.data
}
export async function getApiAdminEvent(id: string): Promise<ApiAdminEvent | undefined> {
  const response = await apiRequest<{ data: ApiAdminEvent }>(`/admin/events/${id}`)
  return response.data
}
export async function createApiEvent(input: ApiEventInput): Promise<ApiAdminEvent> {
  const response = await apiRequest<{ data: ApiAdminEvent }>('/events', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return response.data
}
export async function updateApiEvent(
  id: string,
  input: Partial<ApiEventInput>,
): Promise<ApiAdminEvent> {
  const response = await apiRequest<{ data: ApiAdminEvent }>(`/events/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
  return response.data
}
export async function deleteApiEvent(id: string): Promise<void> {
  await apiRequest(`/events/${id}`, { method: 'DELETE' })
}

export interface ApiAdminUser {
  id: string
  employee_id: string
  full_name: string
  email: string
  department: string
  roles: string
  completed_onboarding?: number | boolean
}
export async function getApiUsers(): Promise<ApiAdminUser[]> {
  const response = await apiRequest<{ data: ApiAdminUser[] }>('/admin/users')
  return response.data
}
export async function saveApiUserRoles(id: string, roles: string[]): Promise<void> {
  await apiRequest(`/admin/users/${id}/roles`, { method: 'PATCH', body: JSON.stringify({ roles }) })
}

export async function saveApiClubLeader(
  clubId: string,
  userId: string | null,
): Promise<{ leaderName: string; leaderUserId: string | null }> {
  const response = await apiRequest<{
    data: { leaderName: string; leaderUserId: string | null }
  }>(`/admin/clubs/${clubId}/leader`, {
    method: 'PATCH',
    body: JSON.stringify({ userId }),
  })
  return response.data
}

export interface ApiAdminClub {
  id: string
  name: string
  category: string
  description: string
  leader_name: string
  leader_user_id?: string | null
  member_count: number
  status: string
  image_url?: string | null
  logo_url?: string | null
}

export interface UpdateClubInput {
  name?: string
  category?: string
  description?: string
  imageUrl?: string | null
  logoUrl?: string | null
  visibility?: 'PUBLIC' | 'PRIVATE'
}

export async function updateApiClub(id: string, input: UpdateClubInput): Promise<ApiAdminClub> {
  const response = await apiRequest<{ data: ApiAdminClub }>(`/admin/clubs/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
  return response.data
}

export async function deleteApiClub(id: string): Promise<void> {
  await apiRequest(`/admin/clubs/${id}`, { method: 'DELETE' })
}
