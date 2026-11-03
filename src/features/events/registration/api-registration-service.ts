import { apiRequest } from '@/lib/api-client'
import type { RegistrationService } from './registration-service'
import type { EventRegistration, RegisterEventInput } from './registration-types'

interface ApiRegistration {
  id: string
  event_id: string
  status: EventRegistration['status']
  registered_at: string
  checked_in_at?: string | null
  short_code?: string | null
  employee_id: string
  full_name: string
  department: string
}
function mapRegistration(row: ApiRegistration): EventRegistration {
  return {
    id: row.id,
    ...(row.short_code ? { shortCode: row.short_code } : {}),
    ticketId: row.id,
    eventId: row.event_id,
    employeeId: row.employee_id,
    status: row.status,
    registeredAt: row.registered_at,
    updatedAt: row.checked_in_at ?? row.registered_at,
    attendeeName: row.full_name,
    employeeCode: row.employee_id,
    department: row.department,
    acceptedRules: true,
    ...(row.checked_in_at ? { checkedInAt: row.checked_in_at } : {}),
    ...(row.status === 'REGISTERED' ? { qrPayload: `mylan-connect://ticket/${row.id}` } : {}),
  }
}
export const apiRegistrationService: RegistrationService = {
  async getMyRegistrations() {
    const response = await apiRequest<{ data: ApiRegistration[] }>('/registrations/me')
    return response.data.map(mapRegistration)
  },
  async register(input: RegisterEventInput) {
    await apiRequest(`/events/${input.eventId}/register`, { method: 'POST' })
    const registrations = await this.getMyRegistrations(input.employeeId)
    const record = registrations.find(
      (item) => item.eventId === input.eventId && item.status !== 'CANCELLED',
    )
    if (!record) throw new Error('Không tìm thấy đăng ký vừa tạo.')
    return record
  },
  async cancel(registrationId: string) {
    const response = await apiRequest<{ data: ApiRegistration }>(
      `/registrations/${registrationId}`,
      { method: 'DELETE' },
    )
    return mapRegistration(response.data)
  },
}
