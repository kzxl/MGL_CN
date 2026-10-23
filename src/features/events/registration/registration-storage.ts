import type {
  EventRegistration,
  RegistrationStatus,
} from '@/features/events/registration/registration-types'

/**
 * Persistence cho registration (mock giai đoạn frontend).
 * Key versioned — đổi shape dữ liệu thì bump v2.
 */
export const REGISTRATION_STORAGE_KEY = 'mylan-connect:event-registrations:v1'

const VALID_STATUSES: RegistrationStatus[] = ['REGISTERED', 'WAITLISTED', 'CANCELLED', 'CHECKED_IN']

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

function optionalString(value: unknown): string | undefined {
  return typeof value === 'string' && value.length > 0 ? value : undefined
}

/** Schema guard thủ công — dữ liệu sai bị loại, không dùng any. */
function isValidRegistration(value: unknown): value is EventRegistration {
  if (!isRecord(value)) return false
  const { id, ticketId, eventId, employeeId, status, registeredAt, updatedAt } = value
  if (typeof id !== 'string' || id.length === 0) return false
  if (typeof ticketId !== 'string' || ticketId.length === 0) return false
  if (typeof eventId !== 'string' || eventId.length === 0) return false
  if (typeof employeeId !== 'string' || employeeId.length === 0) return false
  if (typeof status !== 'string' || !VALID_STATUSES.includes(status as RegistrationStatus)) {
    return false
  }
  if (typeof registeredAt !== 'string') return false
  if (typeof updatedAt !== 'string') return false
  if (typeof value.attendeeName !== 'string') return false
  if (typeof value.employeeCode !== 'string') return false
  if (typeof value.department !== 'string') return false
  if (typeof value.acceptedRules !== 'boolean') return false
  if (value.queuePosition !== undefined && typeof value.queuePosition !== 'number') return false
  if (value.qrPayload !== undefined && typeof value.qrPayload !== 'string') return false
  if (value.checkedInAt !== undefined && typeof value.checkedInAt !== 'string') return false
  if (value.contactExtension !== undefined && typeof value.contactExtension !== 'string')
    return false
  if (value.emergencyContact !== undefined && typeof value.emergencyContact !== 'string')
    return false
  if (value.note !== undefined && typeof value.note !== 'string') return false
  return true
}

/**
 * Đọc toàn bộ registrations.
 * - JSON hỏng → bỏ qua, xoá key, trả [] (không crash).
 * - Từng record sai schema → bị loại, record hợp lệ vẫn giữ.
 */
export function loadRegistrations(): EventRegistration[] {
  if (typeof localStorage === 'undefined') return []
  let raw: string | null
  try {
    raw = localStorage.getItem(REGISTRATION_STORAGE_KEY)
  } catch {
    return []
  }
  if (!raw) return []

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    // JSON hỏng — dọn để tránh lặp lại lỗi
    clearRegistrations()
    return []
  }

  if (!Array.isArray(parsed)) {
    clearRegistrations()
    return []
  }
  return parsed.filter(isValidRegistration)
}

/** Ghi toàn bộ danh sách — chỉ nhận mảng record đã hợp lệ. */
export function saveRegistrations(registrations: EventRegistration[]): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(REGISTRATION_STORAGE_KEY, JSON.stringify(registrations))
  } catch {
    // Storage đầy / bị chặn — mock không crash
  }
}

export function clearRegistrations(): void {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.removeItem(REGISTRATION_STORAGE_KEY)
  } catch {
    // bỏ qua
  }
}

/** Thay thế một record (upsert theo id) — idempotent. */
export function upsertRegistration(record: EventRegistration): void {
  const all = loadRegistrations()
  const index = all.findIndex((item) => item.id === record.id)
  if (index >= 0) {
    all[index] = record
  } else {
    all.push(record)
  }
  saveRegistrations(all)
}

export { optionalString }
