import { useCallback, useEffect, useMemo, useState, type ReactNode } from 'react'

import type { AuthSession, OnboardingData } from '@/features/auth/auth-types'
import { AuthContext, type AuthContextValue } from '@/features/auth/AuthContext'
import { clearSession, loadSession, saveSession } from '@/features/auth/auth-storage'
import {
  createMockSession,
  loginWithMicrosoftMock as mockLogin,
  requestOtp as mockRequestOtp,
  verifyOtp as mockVerifyOtp,
} from '@/features/auth/mock-auth-service'
import {
  apiCompleteOnboarding,
  apiExchangeMicrosoftSso,
  apiLogin,
  apiLogout,
  apiRequestOtp,
  apiVerifyOtp,
} from '@/features/auth/api-auth-service'
import { clearApiToken, isApiMode } from '@/lib/api-client'

/**
 * Nguồn sự thật của phiên đăng nhập: state trong bộ nhớ + localStorage (v1).
 * Chỉ AuthProvider được phép ghi localStorage — component không ghi trực tiếp.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() => loadSession())
  // Mock hiện tại đọc localStorage đồng bộ — isLoading giữ cho tích hợp API thật sau này
  const [isLoading] = useState(false)

  useEffect(() => {
    const expireSession = () => {
      clearSession()
      setSession(null)
    }
    window.addEventListener('mylan-connect:auth-expired', expireSession)
    return () => window.removeEventListener('mylan-connect:auth-expired', expireSession)
  }, [])

  const loginWithMicrosoftMock = useCallback<
    AuthContextValue['loginWithMicrosoftMock']
  >(async () => {
    const next = isApiMode() ? await apiLogin() : await mockLogin()
    saveSession(next)
    setSession(next)
    return next.user
  }, [])

  const loginWithMicrosoftSso = useCallback<AuthContextValue['loginWithMicrosoftSso']>(
    async (code) => {
      const next = await apiExchangeMicrosoftSso(code)
      saveSession(next)
      setSession(next)
      return next.user
    },
    [],
  )

  const requestOtp = useCallback<AuthContextValue['requestOtp']>(async (employeeId) => {
    if (isApiMode()) await apiRequestOtp(employeeId)
    else await mockRequestOtp(employeeId)
  }, [])

  const verifyOtp = useCallback<AuthContextValue['verifyOtp']>(async (employeeId, otp) => {
    const next = isApiMode()
      ? await apiVerifyOtp(employeeId, otp)
      : await mockVerifyOtp(employeeId, otp)
    saveSession(next)
    setSession(next)
    return next.user
  }, [])

  const completeOnboarding = useCallback<AuthContextValue['completeOnboarding']>(
    async (data: OnboardingData): Promise<void> => {
      if (!session) {
        // Không tự tạo session mới — fail rõ ràng thay vì fail-open.
        throw new Error(
          'Không tìm thấy phiên đăng nhập. Vui lòng đăng nhập lại để hoàn tất onboarding.',
        )
      }
      if (isApiMode()) await apiCompleteOnboarding(data)
      const next: AuthSession = {
        ...session,
        user: {
          ...session.user,
          completedOnboarding: true,
          onboardingData: data,
        },
      }
      saveSession(next)
      setSession(next)
    },
    [session],
  )

  const logout = useCallback(() => {
    if (isApiMode()) void apiLogout().catch(() => undefined)
    clearSession()
    clearApiToken()
    setSession(null)
  }, [])

  const resetMockSession = useCallback(() => {
    clearSession()
    clearApiToken()
    setSession(null)
  }, [])

  const setOnboardingCompletedMock = useCallback((completed: boolean) => {
    setSession((current) => {
      const base = current ?? createMockSession(completed)
      const next: AuthSession = { ...base, user: { ...base.user, completedOnboarding: completed } }
      saveSession(next)
      return next
    })
  }, [])

  const value = useMemo<AuthContextValue>(
    () => ({
      session,
      user: session?.user ?? null,
      isAuthenticated: session !== null,
      isLoading,
      loginWithMicrosoftMock,
      loginWithMicrosoftSso,
      requestOtp,
      verifyOtp,
      completeOnboarding,
      logout,
      resetMockSession,
      setOnboardingCompletedMock,
    }),
    [
      session,
      isLoading,
      loginWithMicrosoftMock,
      loginWithMicrosoftSso,
      requestOtp,
      verifyOtp,
      completeOnboarding,
      logout,
      resetMockSession,
      setOnboardingCompletedMock,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
