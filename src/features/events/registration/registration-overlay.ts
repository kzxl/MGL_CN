import type { EventItem, EmployeeRegistrationStatus } from '@/features/events/event-types'
import type { EventRegistration } from '@/features/events/registration/registration-types'
import { isActiveStatus } from '@/features/events/registration/registration-types'

function personalStatusFrom(
  record: EventRegistration | undefined,
  seed: EmployeeRegistrationStatus,
): EmployeeRegistrationStatus {
  if (!record) return seed
  if (record.status === 'CANCELLED') return 'NOT_REGISTERED'
  if (record.status === 'REGISTERED' || record.status === 'CHECKED_IN') return 'REGISTERED'
  return 'WAITLISTED'
}

/**
 * Event view-model: ghép base event data (MOCK seed) với registration records
 * của nhân viên hiện tại — KHÔNG mutate MOCK_EVENTS.
 *
 * Count được tính TỪ RECORD (idempotent): reload bao nhiêu lần cũng không tăng
 * registeredCount nhiều lần, double-submit chỉ tạo 1 record → chỉ +1.
 *
 * Quy tắc delta so với seed:
 * - record REGISTERED/WAITLISTED active: seed đã có personal status tương ứng → delta 0,
 *   ngược lại → +1 (đăng ký mới).
 * - record CANCELLED: seed từng active → −1 (nhả chỗ seed), ngược lại → 0.
 */
export function applyRegistrationOverlay(
  events: EventItem[],
  registrations: EventRegistration[],
): EventItem[] {
  const byEventId = new Map<string, EventRegistration>()
  for (const record of registrations) {
    // Record mới nhất cho mỗi event (theo updatedAt)
    const current = byEventId.get(record.eventId)
    if (!current || record.updatedAt >= current.updatedAt) {
      byEventId.set(record.eventId, record)
    }
  }

  return events.map((event) => {
    const record = byEventId.get(event.id)
    if (!record) return event

    const seedStatus = event.registrationStatus
    const seedRegistered = seedStatus === 'REGISTERED' || seedStatus === 'WAITLISTED'
    const registrationStatus = personalStatusFrom(record, seedStatus)

    let registeredCount = event.registeredCount
    let waitlistCount = event.waitlistCount

    if (record.status === 'REGISTERED' || record.status === 'CHECKED_IN') {
      if (!seedRegistered) registeredCount += 1
    } else if (record.status === 'WAITLISTED') {
      if (seedStatus !== 'WAITLISTED') waitlistCount += 1
    } else if (record.status === 'CANCELLED') {
      if (seedStatus === 'REGISTERED') registeredCount = Math.max(registeredCount - 1, 0)
      if (seedStatus === 'WAITLISTED') waitlistCount = Math.max(waitlistCount - 1, 0)
    }

    return {
      ...event,
      registrationStatus,
      registeredCount,
      waitlistCount,
    }
  })
}

/** Lấy record active (nếu có) của một sự kiện. */
export function findActiveRegistration(
  registrations: EventRegistration[],
  eventId: string,
): EventRegistration | undefined {
  return registrations.find((record) => record.eventId === eventId && isActiveStatus(record.status))
}
