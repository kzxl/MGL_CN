import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AppRoutes } from '@/app/router'
import { AUTH_STORAGE_KEY, clearSession } from '@/features/auth/auth-storage'
import type { UserRole } from '@/features/auth/auth-types'
import { createMockSession } from '@/features/auth/mock-auth-service'
import { renderWithProviders } from '@/test/utils'

const mockUser = createMockSession(true).user
const ADMIN_ROLES: UserRole[] = ['EMPLOYEE', 'ADMIN']
const EMPLOYEE_ROLES: UserRole[] = ['EMPLOYEE']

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

function storedRoles(): string[] {
  const raw = localStorage.getItem(AUTH_STORAGE_KEY)
  return raw ? (JSON.parse(raw) as { user: { roles: string[] } }).user.roles : []
}

beforeEach(() => {
  localStorage.clear()
  vi.stubEnv('VITE_DATA_SOURCE', 'api')
})

afterEach(() => {
  localStorage.clear()
  clearSession()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.stubEnv('VITE_DATA_SOURCE', 'mock')
})

describe('AuthProvider — đồng bộ phiên từ /auth/me', () => {
  it('thu quyền ADMIN từ server, cập nhật storage và chặn /admin ngay', async () => {
    let meCalls = 0
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = requestUrl(input)
      if (url.endsWith('/api/auth/me')) {
        meCalls += 1
        return Promise.resolve(jsonResponse(200, { user: { ...mockUser, roles: EMPLOYEE_ROLES } }))
      }
      return Promise.resolve(jsonResponse(200, { data: null }))
    })
    vi.stubGlobal('fetch', fetchMock)

    const realNow = Date.now
    let clockOffset = 0
    vi.spyOn(Date, 'now').mockImplementation(() => realNow() + clockOffset)

    renderWithProviders(<AppRoutes />, { route: '/admin', roles: ADMIN_ROLES })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Không có quyền truy cập' }),
    ).toBeInTheDocument()
    expect(storedRoles()).toEqual(EMPLOYEE_ROLES)

    const callsBeforeFocus = meCalls
    expect(callsBeforeFocus).toBeGreaterThan(0)
    // Vượt ngưỡng throttle 30 giây rồi quay lại tab → gọi lại /auth/me.
    clockOffset = 31_000
    fireEvent.focus(window)
    clockOffset = 0
    await waitFor(() => expect(meCalls).toBe(callsBeforeFocus + 1))
  })
})
