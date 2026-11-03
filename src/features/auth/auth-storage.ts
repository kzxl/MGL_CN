import type { AuthSession, AuthUser, OnboardingData, UserRole } from '@/features/auth/auth-types'

/** Key có version rõ ràng — đổi version nếu schema thay đổi. */
export const AUTH_STORAGE_KEY = 'mylan-connect:auth:v1'

const VALID_ROLES: readonly UserRole[] = ['EMPLOYEE', 'CLUB_LEADER', 'HR', 'ADMIN', 'MHC_MANAGER']

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function isUserRole(value: unknown): value is UserRole {
  return typeof value === 'string' && (VALID_ROLES as readonly string[]).includes(value)
}

/** Schema guard cho user — dùng chung cho session storage và đồng bộ /auth/me. */
export function isAuthUser(value: unknown): value is AuthUser {
  if (!isRecord(value)) return false

  const requiredStrings = [
    'id',
    'employeeId',
    'fullName',
    'email',
    'department',
    'jobTitle',
    'site',
  ] as const
  for (const key of requiredStrings) {
    if (typeof value[key] !== 'string') return false
  }
  if (value.avatarUrl !== undefined && typeof value.avatarUrl !== 'string') return false
  if (value.coverUrl !== undefined && typeof value.coverUrl !== 'string') return false
  if (typeof value.completedOnboarding !== 'boolean') return false
  if (!Array.isArray(value.roles) || !value.roles.every(isUserRole)) return false
  // onboardingData optional (session cũ không có vẫn đọc được),
  // nhưng nếu tồn tại thì phải đúng schema.
  if (value.onboardingData !== undefined && !isOnboardingData(value.onboardingData)) return false

  return true
}

/** Schema guard thủ công — không dùng any. Trả về false nếu thiếu/sai trường. */
export function isAuthSession(value: unknown): value is AuthSession {
  if (!isRecord(value)) return false
  const { user, authenticatedAt } = value
  if (!isAuthUser(user)) return false
  if (typeof authenticatedAt !== 'string') return false

  return true
}

function isStringArray(value: unknown): value is string[] {
  return Array.isArray(value) && value.every((item) => typeof item === 'string')
}

/** Schema guard cho lựa chọn onboarding 4 bước. */
function isOnboardingData(value: unknown): value is OnboardingData {
  if (!isRecord(value)) return false
  const { interests, timeSlots, communitySuggestions, notifications } = value
  if (!isStringArray(interests)) return false
  if (!isStringArray(timeSlots)) return false
  if (!isStringArray(communitySuggestions)) return false
  if (!isRecord(notifications)) return false
  const notificationKeys = [
    'eventReminders',
    'clubUpdates',
    'appreciationFromColleagues',
    'syncTeamsCalendar',
  ] as const
  return notificationKeys.every((key) => typeof notifications[key] === 'boolean')
}

/** Đọc session an toàn. JSON hỏng hoặc sai schema → bỏ qua, không crash. */
export function loadSession(): AuthSession | null {
  const raw = (() => {
    try {
      return window.localStorage.getItem(AUTH_STORAGE_KEY)
    } catch {
      return null // localStorage không khả dụng
    }
  })()
  if (!raw) return null

  let parsed: unknown
  try {
    parsed = JSON.parse(raw)
  } catch {
    // JSON hỏng → dọn luôn
    try {
      window.localStorage.removeItem(AUTH_STORAGE_KEY)
    } catch {
      // bỏ qua
    }
    return null
  }

  if (!isAuthSession(parsed)) {
    try {
      window.localStorage.removeItem(AUTH_STORAGE_KEY)
    } catch {
      // bỏ qua
    }
    return null
  }
  return parsed
}

export function saveSession(session: AuthSession): void {
  try {
    window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(session))
  } catch {
    // localStorage đầy/không khả dụng — session vẫn sống trong state
  }
}

/** Xóa session (logout). */
export function clearSession(): void {
  try {
    window.localStorage.removeItem(AUTH_STORAGE_KEY)
  } catch {
    // bỏ qua
  }
}
