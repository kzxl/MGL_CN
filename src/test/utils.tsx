import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, type RenderOptions } from '@testing-library/react'
import type { ReactElement, ReactNode } from 'react'
import { MemoryRouter } from 'react-router-dom'

import { AuthProvider } from '@/features/auth/AuthProvider'
import { clearSession, saveSession } from '@/features/auth/auth-storage'
import type { UserRole } from '@/features/auth/auth-types'
import { SessionCacheReset } from '@/features/auth/SessionCacheReset'
import { createMockSession } from '@/features/auth/mock-auth-service'
import { EventBookmarksProvider } from '@/features/events/EventBookmarksProvider'
import { ToastProvider } from '@/components/ui/Toast'

export interface RenderWithProvidersOptions extends RenderOptions {
  /** Đường dẫn khởi tạo cho MemoryRouter */
  route?: string
  /**
   * Seed phiên mock trước khi render:
   * - false/không có: chưa đăng nhập
   * - true: đã đăng nhập, đã hoàn tất onboarding
   * - 'incomplete': đã đăng nhập, chưa hoàn tất onboarding
   */
  authed?: boolean | 'incomplete' | 'admin' | 'mhc' | 'mhc-only' | 'superadmin' | 'club-leader'
  /** Tổ hợp role tùy biến; được ưu tiên hơn `authed` khi seed phiên mock. */
  roles?: UserRole[]
}

/**
 * Render component với QueryClient mới, MemoryRouter, AuthProvider và ToastProvider.
 * QueryClient tạo mới mỗi test để không leak cache giữa các test.
 */
export function renderWithProviders(
  ui: ReactElement,
  options?: RenderWithProvidersOptions,
): ReturnType<typeof render> {
  const { route = '/', authed, roles, ...renderOptions } = options ?? {}

  if (roles) {
    const session = createMockSession(true)
    saveSession({ ...session, user: { ...session.user, roles } })
  } else if (authed === 'admin') {
    const session = createMockSession(true)
    saveSession({ ...session, user: { ...session.user, roles: ['EMPLOYEE', 'HR'] } })
  } else if (authed === 'superadmin') {
    const session = createMockSession(true)
    saveSession({ ...session, user: { ...session.user, roles: ['EMPLOYEE', 'ADMIN'] } })
  } else if (authed === 'mhc-only') {
    const session = createMockSession(true)
    saveSession({ ...session, user: { ...session.user, roles: ['EMPLOYEE', 'MHC_MANAGER'] } })
  } else if (authed === 'club-leader') {
    const session = createMockSession(true)
    saveSession({ ...session, user: { ...session.user, roles: ['EMPLOYEE', 'CLUB_LEADER'] } })
  } else if (authed === 'mhc') {
    const session = createMockSession(true)
    saveSession({
      ...session,
      user: { ...session.user, roles: ['EMPLOYEE', 'HR', 'MHC_MANAGER'] },
    })
  } else if (authed === true) {
    saveSession(createMockSession(true))
  } else if (authed === 'incomplete') {
    saveSession(createMockSession(false))
  } else {
    clearSession()
  }

  const queryClient = new QueryClient({
    defaultOptions: {
      queries: { retry: false },
      mutations: { retry: false },
    },
  })

  function Wrapper({ children }: { children: ReactNode }) {
    return (
      <QueryClientProvider client={queryClient}>
        <MemoryRouter initialEntries={[route]}>
          <AuthProvider>
            <SessionCacheReset />
            <ToastProvider>
              <EventBookmarksProvider>{children}</EventBookmarksProvider>
            </ToastProvider>
          </AuthProvider>
        </MemoryRouter>
      </QueryClientProvider>
    )
  }

  return render(ui, { wrapper: Wrapper, ...renderOptions })
}
