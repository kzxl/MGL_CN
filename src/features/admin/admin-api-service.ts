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
}
interface ApiSettings {
  email_notifications: number
  approval_digest: number
  automatic_checkin: number
  require_two_approvers: number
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
  }))
}
export async function updateApiApproval(id: string, status: ApprovalStatus): Promise<void> {
  await apiRequest(`/admin/approvals/${id}`, { method: 'PATCH', body: JSON.stringify({ status }) })
}
export async function getApiSettings(): Promise<AdminSettings> {
  const { data } = await apiRequest<{ data: ApiSettings }>('/admin/settings')
  return {
    emailNotifications: Boolean(data.email_notifications),
    approvalDigest: Boolean(data.approval_digest),
    automaticCheckin: Boolean(data.automatic_checkin),
    requireTwoApprovers: Boolean(data.require_two_approvers),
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

export interface ApiAdminUser {
  id: string
  employee_id: string
  full_name: string
  email: string
  department: string
  roles: string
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
