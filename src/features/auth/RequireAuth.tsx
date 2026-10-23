import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'

import { CenteredSpinner } from '@/components/ui/CenteredSpinner'
import { useAuth } from '@/features/auth/AuthContext'

/**
 * Yêu cầu đã đăng nhập.
 * - Chưa đăng nhập → /login, lưu route dự định vào location.state.from.
 * - Trạng thái onboarding do RequireOnboarding xử lý (tách bạch, tránh vòng lặp).
 */
export function RequireAuth({ children }: { children: ReactNode }) {
  const { isAuthenticated, isLoading } = useAuth()
  const location = useLocation()

  if (isLoading) return <CenteredSpinner />

  if (!isAuthenticated) {
    return (
      <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />
    )
  }

  return children
}
