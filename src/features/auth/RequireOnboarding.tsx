import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'

import { CenteredSpinner } from '@/components/ui/CenteredSpinner'
import { useAuth } from '@/features/auth/AuthContext'

/**
 * Yêu cầu đã hoàn tất onboarding.
 * - Chưa đăng nhập → /login (phòng hờ, không tạo vòng lặp vì RequireAuth chặn trước).
 * - Chưa onboarding → /onboarding, giữ route dự định trong state.from.
 */
export function RequireOnboarding({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading, user } = useAuth()
  const location = useLocation()

  if (isLoading) return <CenteredSpinner />

  if (!isAuthenticated) {
    return (
      <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />
    )
  }

  if (user && !user.completedOnboarding) {
    return (
      <Navigate
        to="/onboarding"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    )
  }

  return children
}
