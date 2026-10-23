import { MOCK_EVENTS } from '@/features/events/mock-events-data'
import {
  loadRegistrations,
  upsertRegistration,
} from '@/features/events/registration/registration-storage'
import { apiRequest, isApiMode } from '@/lib/api-client'

export interface CheckinResult {
  id: string
  status: 'CHECKED_IN'
  checkedInAt: string
  attendee: { name: string; employeeId: string; department: string }
  event: { id: string; title: string; startAt: string; endAt: string; location: string }
}

function normalizeTicketCode(raw: string): string {
  const trimmed = raw.trim()
  return trimmed.startsWith('mylan-connect://ticket/')
    ? trimmed.slice('mylan-connect://ticket/'.length)
    : trimmed
}

function mockCheckin(rawCode: string): CheckinResult {
  const code = normalizeTicketCode(rawCode)
  if (!code) throw new Error('Vui lòng nhập hoặc quét mã vé.')
  const records = loadRegistrations()
  const record = records.find(
    (item) =>
      item.id === code ||
      item.ticketId === code ||
      item.ticketId.slice(0, 12).toUpperCase() === code.toUpperCase(),
  )
  if (!record) throw new Error('Mã vé không hợp lệ hoặc chưa được đăng ký.')
  if (record.status === 'CANCELLED') throw new Error('Vé đã bị hủy nên không thể check-in.')
  if (record.status === 'CHECKED_IN' || record.checkedInAt)
    throw new Error(
      `Vé đã được check-in lúc ${new Date(record.checkedInAt ?? '').toLocaleString('vi-VN')}.`,
    )
  if (record.status !== 'REGISTERED')
    throw new Error('Vé chưa được xác nhận nên chưa thể check-in.')

  const event = MOCK_EVENTS.find((item) => item.id === record.eventId)
  if (!event) throw new Error('Không tìm thấy sự kiện của vé này.')

  const checkedInAt = new Date().toISOString()
  upsertRegistration({
    ...record,
    status: 'CHECKED_IN',
    checkedInAt,
    updatedAt: checkedInAt,
    qrPayload: undefined,
  })
  return {
    id: record.id,
    status: 'CHECKED_IN',
    checkedInAt,
    attendee: {
      name: record.attendeeName || 'Nhân viên Mỹ Lan',
      employeeId: record.employeeCode || record.employeeId,
      department: record.department || '—',
    },
    event: {
      id: event.id,
      title: event.title,
      startAt: event.startAt,
      endAt: event.endAt,
      location: event.locationName,
    },
  }
}

export async function checkinTicket(code: string): Promise<CheckinResult> {
  if (!isApiMode()) return mockCheckin(code)
  const response = await apiRequest<{ data: CheckinResult }>('/admin/checkin', {
    method: 'POST',
    body: JSON.stringify({ code }),
  })
  return response.data
}
