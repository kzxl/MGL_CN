import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'

import { CenteredSpinner } from '@/components/ui/CenteredSpinner'
import { useAuth } from '@/features/auth/AuthContext'
import type { UserRole } from '@/features/auth/auth-types'
import { AccessDeniedPage } from '@/pages/AccessDeniedPage'

interface RequireRoleProps {
  roles: UserRole[]
  children: ReactNode
}

/**
 * Yêu cầu một trong các vai trò được chỉ định.
 * Không tự ý cấp quyền — mock user hiện tại chỉ có EMPLOYEE nên /admin bị từ chối.
 */
export function RequireRole({ roles, children }: RequireRoleProps) {
  const { isAuthenticated, isLoading, user } = useAuth()
  const location = useLocation()

  if (isLoading) return <CenteredSpinner />

  if (!isAuthenticated) {
    return (
      <Navigate to="/login" replace state={{ from: `${location.pathname}${location.search}` }} />
    )
  }

  if (!user || !user.roles.some((role) => roles.includes(role))) {
    return <AccessDeniedPage />
  }

  return children
}
