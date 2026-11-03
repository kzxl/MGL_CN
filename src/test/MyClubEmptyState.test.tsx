import { screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AppRoutes } from '@/app/router'
import { clearSession } from '@/features/auth/auth-storage'
import type { UserRole } from '@/features/auth/auth-types'
import { createMockSession } from '@/features/auth/mock-auth-service'
import { renderWithProviders } from '@/test/utils'

const mockSession = createMockSession(true)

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

function stubMyClubs(hasActiveClubs: boolean, roles: UserRole[]) {
  const fetchMock = vi.fn((input: RequestInfo | URL) => {
    const url = requestUrl(input)
    if (url.endsWith('/api/my-clubs'))
      return Promise.resolve(jsonResponse(200, { data: [], meta: { hasActiveClubs } }))
    if (url.endsWith('/api/auth/me'))
      return Promise.resolve(jsonResponse(200, { user: { ...mockSession.user, roles } }))
    return Promise.resolve(jsonResponse(404, { message: 'Không tìm thấy.' }))
  })
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

beforeEach(() => {
  localStorage.clear()
  vi.stubEnv('VITE_DATA_SOURCE', 'api')
})

afterEach(() => {
  localStorage.clear()
  clearSession()
  vi.unstubAllGlobals()
  vi.stubEnv('VITE_DATA_SOURCE', 'mock')
})

describe('MyClubPage — empty state theo meta.hasActiveClubs', () => {
  it('phân biệt chưa phân công CLB với hệ thống chưa có CLB hoạt động', async () => {
    stubMyClubs(true, ['EMPLOYEE', 'CLUB_LEADER'])
    const { unmount } = renderWithProviders(<AppRoutes />, {
      route: '/my-club',
      roles: ['EMPLOYEE', 'CLUB_LEADER'],
    })
    expect(
      await screen.findByText(
        'Bạn chưa được phân công CLB. Vui lòng liên hệ quản trị viên để được gán CLB phụ trách.',
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'CLB của tôi' })).toBeInTheDocument()
    expect(screen.queryByText('Chưa có câu lạc bộ hoạt động')).not.toBeInTheDocument()
    expect(screen.queryByText(/ADMIN có thể quản lý tất cả câu lạc bộ/)).not.toBeInTheDocument()
    unmount()

    stubMyClubs(false, ['EMPLOYEE', 'CLUB_LEADER'])
    renderWithProviders(<AppRoutes />, { route: '/my-club', roles: ['EMPLOYEE', 'CLUB_LEADER'] })
    expect(await screen.findByText('Hệ thống chưa có CLB nào đang hoạt động.')).toBeInTheDocument()
    expect(
      screen.getByRole('heading', { name: 'Chưa có câu lạc bộ hoạt động' }),
    ).toBeInTheDocument()
    expect(screen.queryByText(/Bạn chưa được phân công CLB/)).not.toBeInTheDocument()
  })

  it('tài khoản vừa ADMIN vừa CLUB_LEADER không còn thấy copy quản trị toàn bộ CLB', async () => {
    stubMyClubs(false, ['EMPLOYEE', 'CLUB_LEADER', 'ADMIN'])
    renderWithProviders(<AppRoutes />, {
      route: '/my-club',
      roles: ['EMPLOYEE', 'CLUB_LEADER', 'ADMIN'],
    })
    expect(await screen.findByText('Hệ thống chưa có CLB nào đang hoạt động.')).toBeInTheDocument()
    expect(screen.queryByText(/ADMIN có thể quản lý tất cả câu lạc bộ/)).not.toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Quản lý câu lạc bộ' })).not.toBeInTheDocument()
  })
})
