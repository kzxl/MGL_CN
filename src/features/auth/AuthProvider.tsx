import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'

import type {
  AuthSession,
  AuthUser,
  InternalLoginOutcome,
  OnboardingData,
} from '@/features/auth/auth-types'
import { AuthContext, type AuthContextValue } from '@/features/auth/AuthContext'
import {
  AUTH_STORAGE_KEY,
  clearSession,
  isAuthUser,
  loadSession,
  saveSession,
} from '@/features/auth/auth-storage'
import {
  createMockSession,
  loginWithMicrosoftMock as mockLogin,
  requestOtp as mockRequestOtp,
  verifyOtp as mockVerifyOtp,
} from '@/features/auth/mock-auth-service'
import {
  apiCompleteOnboarding,
  apiCurrentUser,
  apiExchangeMicrosoftSso,
  apiInternalLogin,
  apiLogin,
  apiLogout,
  apiRequestOtp,
  apiVerifyInternalTwoFactor,
  apiVerifyOtp,
} from '@/features/auth/api-auth-service'
import { ApiError, clearApiToken, isApiMode, setSessionRefreshListener } from '@/lib/api-client'

const ROLES_CHANGED_EVENT = 'mylan-connect:roles-changed'
const SESSION_SYNC_INTERVAL_MS = 30_000

function sameRoles(left: readonly string[], right: readonly string[]) {
  return left.length === right.length && left.every((role) => right.includes(role))
}

/**
 * Nguồn sự thật của phiên đăng nhập: state trong bộ nhớ + localStorage (v1).
 * Chỉ AuthProvider được phép ghi localStorage — component không ghi trực tiếp.
 */
export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<AuthSession | null>(() => loadSession())
  // Mock hiện tại đọc localStorage đồng bộ — isLoading giữ cho tích hợp API thật sau này
  const [isLoading] = useState(false)
  const sessionRef = useRef<AuthSession | null>(session)
  const lastSyncAt = useRef(0)
  const syncInFlight = useRef(false)

  useEffect(() => {
    sessionRef.current = session
  }, [session])

  // Tránh gọi /auth/me ngay sau khi vừa đăng nhập (response login đã có user mới).
  useEffect(() => {
    if (session) lastSyncAt.current = Date.now()
  }, [session])

  useEffect(() => {
    const expireSession = () => {
      sessionRef.current = null
      clearSession()
      setSession(null)
    }
    window.addEventListener('mylan-connect:auth-expired', expireSession)
    return () => window.removeEventListener('mylan-connect:auth-expired', expireSession)
  }, [])

  // Đồng bộ đăng nhập/đăng xuất giữa nhiều tab của cùng trình duyệt.
  useEffect(() => {
    const syncSession = (event: StorageEvent) => {
      if (event.key !== AUTH_STORAGE_KEY) return
      const next = event.newValue ? loadSession() : null
      sessionRef.current = next
      setSession(next)
    }
    window.addEventListener('storage', syncSession)
    return () => window.removeEventListener('storage', syncSession)
  }, [])

  /** Áp user mới từ /auth/me hoặc response refresh, giữ nguyên dữ liệu cục bộ. */
  const applyUser = useCallback((incoming: AuthUser) => {
    const current = sessionRef.current
    if (!current) return
    const nextUser: AuthUser = {
      ...incoming,
      ...(current.user.onboardingData ? { onboardingData: current.user.onboardingData } : {}),
    }
    const next: AuthSession = { ...current, user: nextUser }
    sessionRef.current = next
    saveSession(next)
    setSession(next)
    if (!sameRoles(current.user.roles, nextUser.roles))
      window.dispatchEvent(new Event(ROLES_CHANGED_EVENT))
  }, [])

  useEffect(
    () =>
      setSessionRefreshListener((user) => {
        if (isAuthUser(user)) applyUser(user)
      }),
    [applyUser],
  )

  const syncCurrentUser = useCallback(async () => {
    if (!isApiMode() || !sessionRef.current || syncInFlight.current) return
    syncInFlight.current = true
    lastSyncAt.current = Date.now()
    try {
      const user = await apiCurrentUser()
      if (isAuthUser(user)) applyUser(user)
    } catch (error) {
      // Chỉ kết thúc phiên khi server xác nhận token/phiên không còn hợp lệ.
      if (error instanceof ApiError && (error.status === 401 || error.status === 403)) {
        sessionRef.current = null
        clearSession()
        clearApiToken()
        setSession(null)
      }
    } finally {
      syncInFlight.current = false
    }
  }, [applyUser])

  // Đồng bộ role từ server khi mở app (session có sẵn) và khi quay lại tab.
  useEffect(() => {
    if (!isApiMode()) return
    if (sessionRef.current) void syncCurrentUser()
    const syncIfIdle = () => {
      if (Date.now() - lastSyncAt.current < SESSION_SYNC_INTERVAL_MS) return
      void syncCurrentUser()
    }
    const onVisibilityChange = () => {
      if (document.visibilityState === 'visible') syncIfIdle()
    }
    window.addEventListener('focus', syncIfIdle)
    document.addEventListener('visibilitychange', onVisibilityChange)
    return () => {
      window.removeEventListener('focus', syncIfIdle)
      document.removeEventListener('visibilitychange', onVisibilityChange)
    }
  }, [syncCurrentUser])

  const loginWithMicrosoftMock = useCallback<
    AuthContextValue['loginWithMicrosoftMock']
  >(async () => {
    const next = isApiMode() ? await apiLogin() : await mockLogin()
    sessionRef.current = next
    saveSession(next)
    setSession(next)
    return next.user
  }, [])

  const loginWithInternalAccount = useCallback<AuthContextValue['loginWithInternalAccount']>(
    async (employeeCode, password) => {
      if (!isApiMode())
        throw new Error('Đăng nhập tài khoản nội bộ chỉ khả dụng khi ứng dụng kết nối API.')
      const result = await apiInternalLogin(employeeCode, password)
      if ('challenge' in result) {
        const outcome: InternalLoginOutcome = {
          kind: 'two-factor',
          employeeCode: result.challenge.employeeCode,
          ...(result.challenge.message ? { message: result.challenge.message } : {}),
        }
        return outcome
      }
      sessionRef.current = result.session
      saveSession(result.session)
      setSession(result.session)
      return { kind: 'authenticated', user: result.session.user }
    },
    [],
  )

  const verifyInternalTwoFactor = useCallback<AuthContextValue['verifyInternalTwoFactor']>(
    async (employeeCode, password, code) => {
      const next = await apiVerifyInternalTwoFactor(employeeCode, password, code)
      sessionRef.current = next
      saveSession(next)
      setSession(next)
      return next.user
    },
    [],
  )

  const loginWithMicrosoftSso = useCallback<AuthContextValue['loginWithMicrosoftSso']>(
    async (code) => {
      const next = await apiExchangeMicrosoftSso(code)
      sessionRef.current = next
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
    sessionRef.current = next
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
      sessionRef.current = next
      saveSession(next)
      setSession(next)
    },
    [session],
  )

  const updateProfileMedia = useCallback<AuthContextValue['updateProfileMedia']>((media) => {
    setSession((current) => {
      if (!current) return current
      const user = { ...current.user }
      if (media.avatarUrl !== undefined) {
        if (media.avatarUrl) user.avatarUrl = media.avatarUrl
        else delete user.avatarUrl
      }
      if (media.coverUrl !== undefined) {
        if (media.coverUrl) user.coverUrl = media.coverUrl
        else delete user.coverUrl
      }
      const next: AuthSession = { ...current, user }
      saveSession(next)
      return next
    })
  }, [])

  const logout = useCallback(() => {
    if (isApiMode()) void apiLogout().catch(() => undefined)
    sessionRef.current = null
    clearSession()
    clearApiToken()
    setSession(null)
  }, [])

  const resetMockSession = useCallback(() => {
    sessionRef.current = null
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
      loginWithInternalAccount,
      verifyInternalTwoFactor,
      loginWithMicrosoftSso,
      requestOtp,
      verifyOtp,
      completeOnboarding,
      updateProfileMedia,
      logout,
      resetMockSession,
      setOnboardingCompletedMock,
    }),
    [
      session,
      isLoading,
      loginWithMicrosoftMock,
      loginWithInternalAccount,
      verifyInternalTwoFactor,
      loginWithMicrosoftSso,
      requestOtp,
      verifyOtp,
      completeOnboarding,
      updateProfileMedia,
      logout,
      resetMockSession,
      setOnboardingCompletedMock,
    ],
  )

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}
