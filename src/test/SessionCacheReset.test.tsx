import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { render, screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AuthProvider } from '@/features/auth/AuthProvider'
import { useAuth } from '@/features/auth/AuthContext'
import { AUTH_STORAGE_KEY, clearSession, saveSession } from '@/features/auth/auth-storage'
import type { UserRole } from '@/features/auth/auth-types'
import { SessionCacheReset } from '@/features/auth/SessionCacheReset'
import { createMockSession } from '@/features/auth/mock-auth-service'

function jsonResponse(status: number, body: unknown): Response {
  return {
    ok: status >= 200 && status < 300,
    status,
    json: () => Promise.resolve(body),
  } as Response
}

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input
  return input instanceof URL ? input.href : input.url
}

function LogoutButton() {
  const { logout } = useAuth()
  return (
    <button type="button" onClick={logout}>
      Đăng xuất
    </button>
  )
}

function renderWithCache() {
  const queryClient = new QueryClient()
  queryClient.setQueryData(['mhc', 'absences'], { reason: 'Bệnh tim bẩm sinh' })
  render(
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <SessionCacheReset />
        <LogoutButton />
      </AuthProvider>
    </QueryClientProvider>,
  )
  return queryClient
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  localStorage.clear()
  clearSession()
  vi.unstubAllGlobals()
  vi.stubEnv('VITE_DATA_SOURCE', 'mock')
})

describe('SessionCacheReset — không rò rỉ cache giữa các phiên', () => {
  it('xóa toàn bộ cache khi đăng xuất', async () => {
    vi.stubEnv('VITE_DATA_SOURCE', 'mock')
    saveSession(createMockSession(true))
    const queryClient = renderWithCache()
    expect(queryClient.getQueryData(['mhc', 'absences'])).toBeDefined()

    await userEvent.setup().click(screen.getByRole('button', { name: 'Đăng xuất' }))

    expect(queryClient.getQueryData(['mhc', 'absences'])).toBeUndefined()
    expect(localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull()
  })

  it('xóa cache khi quyền của phiên hiện tại thay đổi', async () => {
    vi.stubEnv('VITE_DATA_SOURCE', 'api')
    const mockUser = createMockSession(true).user
    const adminRoles: UserRole[] = ['EMPLOYEE', 'ADMIN']
    saveSession({ ...createMockSession(true), user: { ...mockUser, roles: adminRoles } })
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) => {
        if (requestUrl(input).endsWith('/api/auth/me'))
          return Promise.resolve(jsonResponse(200, { user: { ...mockUser, roles: ['EMPLOYEE'] } }))
        return Promise.resolve(jsonResponse(200, { data: null }))
      }),
    )
    const queryClient = renderWithCache()

    await waitFor(() => expect(queryClient.getQueryData(['mhc', 'absences'])).toBeUndefined())
  })
})
