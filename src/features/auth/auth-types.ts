export type UserRole = 'EMPLOYEE' | 'CLUB_LEADER' | 'HR' | 'ADMIN' | 'MHC_MANAGER'

export interface AuthUser {
  id: string
  employeeId: string
  fullName: string
  email: string
  department: string
  jobTitle: string
  site: string
  avatarUrl?: string
  coverUrl?: string
  roles: UserRole[]
  completedOnboarding: boolean
  /**
   * Lựa chọn 4 bước onboarding. Optional để đọc được session cũ
   * tạo trước khi có trường này (backward compatibility).
   */
  onboardingData?: OnboardingData
}

export interface AuthSession {
  user: AuthUser
  authenticatedAt: string
}

/** Kết quả đăng nhập bằng tài khoản nhân viên MLG thật. */
export type InternalLoginOutcome =
  | { kind: 'authenticated'; user: AuthUser }
  | { kind: 'two-factor'; employeeCode: string; message?: string }

/** Dữ liệu người dùng chọn trong 4 bước onboarding. */
export interface OnboardingData {
  interests: string[]
  timeSlots: string[]
  communitySuggestions: string[]
  notifications: {
    eventReminders: boolean
    clubUpdates: boolean
    appreciationFromColleagues: boolean
    syncTeamsCalendar: boolean
  }
}
