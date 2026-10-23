import { createContext, useContext } from 'react'

import type { AuthSession, AuthUser, OnboardingData } from '@/features/auth/auth-types'

export interface AuthContextValue {
  session: AuthSession | null
  user: AuthUser | null
  isAuthenticated: boolean
  isLoading: boolean
  loginWithMicrosoftMock: () => Promise<AuthUser>
  /** Hoàn tất đăng nhập Microsoft Entra ID bằng mã trao đổi một lần. */
  loginWithMicrosoftSso: (code: string) => Promise<AuthUser>
  requestOtp: (employeeId: string) => Promise<void>
  verifyOtp: (employeeId: string, otp: string) => Promise<AuthUser>
  completeOnboarding: (data: OnboardingData) => Promise<void>
  logout: () => void
  /** Development/test: xóa session mock. */
  resetMockSession: () => void
  /** Development/test: đánh dấu trạng thái onboarding của session hiện tại. */
  setOnboardingCompletedMock: (completed: boolean) => void
}

export const AuthContext = createContext<AuthContextValue | null>(null)

export function useAuth(): AuthContextValue {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth phải được dùng bên trong <AuthProvider>')
  }
  return context
}
