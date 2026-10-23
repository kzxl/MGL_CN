export type UserRole = 'EMPLOYEE' | 'CLUB_LEADER' | 'HR' | 'ADMIN'

export interface AuthUser {
  id: string
  employeeId: string
  fullName: string
  email: string
  department: string
  jobTitle: string
  site: string
  avatarUrl?: string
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
