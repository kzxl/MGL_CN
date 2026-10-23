import { mockRegistrationService } from '@/features/events/registration/mock-registration-service'
import { apiRegistrationService } from '@/features/events/registration/api-registration-service'
import { isApiMode } from '@/lib/api-client'
import type {
  EventRegistration,
  RegisterEventInput,
} from '@/features/events/registration/registration-types'

/**
 * Interface độc lập giữa UI và nguồn dữ liệu registration.
 * Khi có API thật, chỉ cần setRegistrationService(<implementation mới>).
 */
export interface RegistrationService {
  /** Toàn bộ registration của một employee (kể cả đã hủy). */
  getMyRegistrations(employeeId: string): Promise<EventRegistration[]>
  /** Đăng ký hoặc vào danh sách chờ — idempotent khi trùng employee + event active. */
  register(input: RegisterEventInput): Promise<EventRegistration>
  /** Hủy đăng ký — record chuyển CANCELLED, không xóa khỏi lịch sử. */
  cancel(registrationId: string, employeeId: string): Promise<EventRegistration>
}

let currentService: RegistrationService = isApiMode()
  ? apiRegistrationService
  : mockRegistrationService

export function getRegistrationService(): RegistrationService {
  return currentService
}

export function setRegistrationService(service: RegistrationService): void {
  currentService = service
}

/** Trả về mock mặc định — dùng trong test để dọn state toàn cục. */
export function resetRegistrationService(): void {
  currentService = mockRegistrationService
}
