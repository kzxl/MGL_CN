import { MOCK_EVENTS } from '@/features/events/mock-events-data'
import {
  loadRegistrations,
  saveRegistrations,
  upsertRegistration,
} from '@/features/events/registration/registration-storage'
import type { RegistrationService } from '@/features/events/registration/registration-service'
import {
  buildQrPayload,
  isActiveStatus,
  type EventRegistration,
  type RegisterEventInput,
} from '@/features/events/registration/registration-types'

/**
 * Mock service — giả lập độ trễ mạng 250–450ms.
 * Persistence qua registration-storage; khi có API thật chỉ cần thay implementation.
 */

/** Test/QA hook: buộc mutation lỗi — KHÔNG dùng trong UI production. */
let forceError = false
export function setMockRegistrationServiceError(next: boolean): void {
  forceError = next
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

async function simulateNetwork(): Promise<void> {
  if (forceError) {
    await delay(250)
    throw new Error('Không thể lưu đăng ký lúc này. Vui lòng thử lại.')
  }
  await delay(250 + Math.random() * 200)
}

/** Sinh ID ổn định — crypto.randomUUID với fallback an toàn. */
export function generateRegistrationId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  return `reg-${Date.now()}-${Math.random().toString(36).slice(2, 10)}`
}

/**
 * Tạo implicit record cho các sự kiện mà mock data seed đã ghi người dùng
 * đã đăng ký (registrationStatus seed = REGISTERED/WAITLISTED) nhưng chưa có
 * record trong storage — để My Tickets và hủy đăng ký hoạt động nhất quán.
 * Idempotent: đã có record (kể cả CANCELLED) thì không tái tạo.
 */
function syncSeedRegistrations(employeeId: string): void {
  const all = loadRegistrations()
  const existing = new Set(
    all.filter((record) => record.employeeId === employeeId).map((record) => record.eventId),
  )
  const now = new Date().toISOString()
  const created: EventRegistration[] = []

  for (const event of MOCK_EVENTS) {
    if (existing.has(event.id)) continue
    const seedStatus =
      event.registrationStatus === 'REGISTERED'
        ? 'REGISTERED'
        : event.registrationStatus === 'WAITLISTED'
          ? 'WAITLISTED'
          : null
    if (!seedStatus) continue

    const id = generateRegistrationId()
    created.push({
      id,
      ticketId: id,
      eventId: event.id,
      employeeId,
      status: seedStatus,
      registeredAt: now,
      updatedAt: now,
      attendeeName: '',
      employeeCode: '',
      department: '',
      acceptedRules: true,
      ...(seedStatus === 'REGISTERED' ? { qrPayload: buildQrPayload(id) } : {}),
    })
  }

  if (created.length > 0) {
    saveRegistrations([...all, ...created])
  }
}

export const mockRegistrationService: RegistrationService = {
  async getMyRegistrations(employeeId: string): Promise<EventRegistration[]> {
    await simulateNetwork()
    syncSeedRegistrations(employeeId)
    return loadRegistrations()
      .filter((record) => record.employeeId === employeeId)
      .sort((a, b) => b.registeredAt.localeCompare(a.registeredAt))
  },

  async register(input: RegisterEventInput): Promise<EventRegistration> {
    await simulateNetwork()
    syncSeedRegistrations(input.employeeId)

    // Idempotent: đã có registration active cho sự kiện này → trả record hiện tại
    const existingActive = loadRegistrations().find(
      (record) =>
        record.employeeId === input.employeeId &&
        record.eventId === input.eventId &&
        isActiveStatus(record.status),
    )
    if (existingActive) return existingActive

    const event = MOCK_EVENTS.find((item) => item.id === input.eventId)
    if (!event) {
      throw new Error('Không tìm thấy sự kiện để đăng ký.')
    }

    const isWaitlist = event.availability === 'FULL_WAITLIST'
    const id = generateRegistrationId()
    const now = new Date().toISOString()

    const record: EventRegistration = {
      id,
      ticketId: id,
      eventId: event.id,
      employeeId: input.employeeId,
      status: isWaitlist ? 'WAITLISTED' : 'REGISTERED',
      registeredAt: now,
      updatedAt: now,
      attendeeName: input.attendeeName,
      employeeCode: input.employeeCode,
      department: input.department,
      contactExtension: input.contactExtension,
      emergencyContact: input.emergencyContact,
      note: input.note,
      acceptedRules: input.acceptedRules,
      ...(isWaitlist ? { queuePosition: event.waitlistCount + 1 } : {}),
      // Vé chờ không có QR hoạt động
      ...(isWaitlist ? {} : { qrPayload: buildQrPayload(id) }),
    }

    upsertRegistration(record)
    return record
  },

  async cancel(registrationId: string, employeeId: string): Promise<EventRegistration> {
    await simulateNetwork()
    const all = loadRegistrations()
    const record = all.find((item) => item.id === registrationId && item.employeeId === employeeId)
    if (!record) {
      throw new Error('Không tìm thấy đăng ký để hủy.')
    }
    if (record.status === 'CANCELLED') return record

    if (
      record.status === 'CHECKED_IN' ||
      record.checkedInAt ||
      (record.status !== 'REGISTERED' && record.status !== 'WAITLISTED')
    ) {
      throw new Error('Vé đã check-in hoặc không còn hiệu lực nên không thể hủy.')
    }

    const event = MOCK_EVENTS.find((item) => item.id === record.eventId)
    if (!event) {
      throw new Error('Không tìm thấy sự kiện của đăng ký này.')
    }
    if (event.status !== 'UPCOMING' || new Date(event.startAt).getTime() <= Date.now()) {
      throw new Error('Sự kiện đã bắt đầu hoặc kết thúc nên không thể hủy đăng ký.')
    }

    const updated: EventRegistration = {
      ...record,
      status: 'CANCELLED',
      // QR bị vô hiệu hóa khi hủy
      qrPayload: undefined,
      queuePosition: undefined,
      updatedAt: new Date().toISOString(),
    }
    upsertRegistration(updated)
    return updated
  },
}
