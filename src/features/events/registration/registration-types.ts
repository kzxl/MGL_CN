/** Model đăng ký sự kiện — dữ liệu mẫu năm 2026, chuẩn hóa cho API thật sau này. */

export type RegistrationStatus = 'REGISTERED' | 'WAITLISTED' | 'CANCELLED' | 'CHECKED_IN'

export interface EventRegistration {
  /** ID duy nhất — đồng thời là ticketId cho trang /my-tickets/:ticketId */
  id: string
  /** Mã vé ngắn 12 ký tự dùng khi check-in (API mode) */
  shortCode?: string
  ticketId: string
  eventId: string
  /** Gắn với nhân viên — registration chỉ hợp lệ trong phiên của employee này */
  employeeId: string
  status: RegistrationStatus
  registeredAt: string
  updatedAt: string
  attendeeName: string
  /** Mã nhân viên, ví dụ ML-2022-084 */
  employeeCode: string
  department: string
  /** Số nội bộ / liên hệ — optional */
  contactExtension?: string
  /** Người liên hệ khẩn cấp — optional */
  emergencyContact?: string
  /** Ghi chú của người đăng ký — optional */
  note?: string
  acceptedRules: boolean
  /** Vị trí trong danh sách chờ — chỉ có khi WAITLISTED */
  queuePosition?: number
  /** Payload QR check-in — chỉ có khi vé đang hoạt động (REGISTERED) */
  qrPayload?: string
  /** Đã check-in — chuẩn bị cho milestone vận hành sự kiện */
  checkedInAt?: string
}

/** Input tạo đăng ký từ form. */
export interface RegisterEventInput {
  eventId: string
  employeeId: string
  attendeeName: string
  employeeCode: string
  department: string
  contactExtension?: string
  emergencyContact?: string
  note?: string
  acceptedRules: boolean
}

export const REGISTRATION_STATUS_LABELS: Record<RegistrationStatus, string> = {
  REGISTERED: 'Đã đăng ký',
  WAITLISTED: 'Đang trong danh sách chờ',
  CANCELLED: 'Đã hủy',
  CHECKED_IN: 'Đã check-in',
}

/** Trạng thái còn hiệu lực (không hủy, chưa hủy). */
export function isActiveStatus(status: RegistrationStatus): boolean {
  return status === 'REGISTERED' || status === 'WAITLISTED' || status === 'CHECKED_IN'
}

/** Payload QR — chỉ chứa ticketId, KHÔNG chứa thông tin cá nhân. */
export function buildQrPayload(ticketId: string): string {
  return `mylan-connect://ticket/${ticketId}`
}
