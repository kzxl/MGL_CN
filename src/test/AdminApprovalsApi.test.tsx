import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AppRoutes } from '@/app/router'
import { clearSession } from '@/features/auth/auth-storage'
import { createMockSession } from '@/features/auth/mock-auth-service'
import { renderWithProviders } from '@/test/utils'

const ME_USER = {
  ...createMockSession(true).user,
  roles: ['EMPLOYEE', 'HR'] as const,
}

const API_APPROVAL = {
  id: 'approval-api-1',
  type: 'CLUB',
  title: 'Yêu cầu kiểm thử API',
  requester: 'Đỗ Hoàng Minh',
  detail: 'Nội dung kiểm thử phê duyệt qua API.',
  created_at: '2026-09-24T08:10:00+07:00',
  status: 'PENDING',
}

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

describe('AdminApprovalsPage — chế độ API', () => {
  it('chỉ hiển thị dữ liệu thật và ngày gửi lấy từ createdAt', async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      if (requestUrl(input).endsWith('/api/auth/me'))
        return Promise.resolve(jsonResponse(200, { user: ME_USER }))
      return Promise.resolve(jsonResponse(200, { data: [API_APPROVAL] }))
    })
    vi.stubGlobal('fetch', fetchMock)

    renderWithProviders(<AppRoutes />, { route: '/admin/approvals', authed: 'admin' })

    expect(await screen.findByText('Yêu cầu kiểm thử API')).toBeInTheDocument()
    expect(screen.getByText(/Gửi ngày 24\/09\/2026/)).toBeInTheDocument()
    expect(screen.queryByText('CLB Cờ vua & Tư duy chiến thuật')).not.toBeInTheDocument()
    // /auth/me được gọi khi AuthProvider mount; request dữ liệu đầu tiên vẫn là approvals.
    const dataCalls = fetchMock.mock.calls.filter(
      ([input]) => !requestUrl(input).endsWith('/api/auth/me'),
    )
    expect(dataCalls.length).toBeGreaterThan(0)
    expect(requestUrl(dataCalls[0][0])).toContain('/api/admin/approvals')
  })

  it('hiển thị lỗi và không rơi về dữ liệu mock khi tải thất bại', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) => {
        if (requestUrl(input).endsWith('/api/auth/me'))
          return Promise.resolve(jsonResponse(200, { user: ME_USER }))
        return Promise.resolve(jsonResponse(503, { message: 'Máy chủ tạm thời gián đoạn.' }))
      }),
    )

    renderWithProviders(<AppRoutes />, { route: '/admin/approvals', authed: 'admin' })

    expect(await screen.findByRole('alert')).toHaveTextContent('Máy chủ tạm thời gián đoạn.')
    expect(screen.getByRole('button', { name: 'Thử lại' })).toBeInTheDocument()
    expect(screen.queryByText('CLB Cờ vua & Tư duy chiến thuật')).not.toBeInTheDocument()
  })

  it('báo lỗi và giữ trạng thái Chờ duyệt khi PATCH thất bại', async () => {
    const fetchMock = vi.fn((_input: RequestInfo | URL, init?: RequestInit) => {
      if (requestUrl(_input).endsWith('/api/auth/me'))
        return Promise.resolve(jsonResponse(200, { user: ME_USER }))
      if (init?.method === 'PATCH')
        return Promise.resolve(jsonResponse(500, { message: 'Không thể duyệt lúc này.' }))
      return Promise.resolve(jsonResponse(200, { data: [API_APPROVAL] }))
    })
    vi.stubGlobal('fetch', fetchMock)

    const user = userEvent.setup()
    renderWithProviders(<AppRoutes />, { route: '/admin/approvals', authed: 'admin' })

    await user.click(await screen.findByRole('button', { name: 'Duyệt' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Không thể duyệt lúc này.')
    expect(screen.getByText('Yêu cầu kiểm thử API')).toBeInTheDocument()
    expect(screen.getByRole('button', { name: 'Duyệt' })).toBeInTheDocument()
    expect(screen.getAllByText('Chờ duyệt').length).toBeGreaterThanOrEqual(2)
    expect(
      fetchMock.mock.calls.some(
        ([input, init]) =>
          requestUrl(input).endsWith('/api/admin/approvals/approval-api-1') &&
          init?.method === 'PATCH',
      ),
    ).toBe(true)
  })
})
