import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { apiRequest, setSessionRefreshListener } from '@/lib/api-client'

const TOKEN_KEY = 'mylan-connect:api-token:v1'

function mockResponse(status: number, body: unknown): Response {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: () => Promise.resolve(body),
    text: () => Promise.resolve(JSON.stringify(body)),
  } as Response
}

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input
  return input instanceof URL ? input.href : input.url
}

beforeEach(() => {
  localStorage.clear()
})

afterEach(() => {
  localStorage.clear()
  vi.unstubAllGlobals()
})

describe('api-client — nhiều tab', () => {
  it('dùng token mới do tab khác ghi thay vì kết luận phiên hết hạn', async () => {
    localStorage.setItem(TOKEN_KEY, 'old-token')
    const authorizations: string[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const headers = (init?.headers ?? {}) as Record<string, string>
        authorizations.push(headers.Authorization ?? '')
        if (authorizations.length === 1) {
          expect(requestUrl(input)).toContain('/api/notifications')
          // Tab khác vừa đăng nhập lại trong lúc request cũ đang bay.
          localStorage.setItem(TOKEN_KEY, 'new-token')
          return Promise.resolve(mockResponse(401, { error: 'EXPIRED' }))
        }
        return Promise.resolve(mockResponse(200, { data: 'ok' }))
      }),
    )

    const result = await apiRequest<{ data: string }>('/notifications')

    expect(result).toEqual({ data: 'ok' })
    expect(authorizations).toEqual(['Bearer old-token', 'Bearer new-token'])
    expect(localStorage.getItem(TOKEN_KEY)).toBe('new-token')
  })

  it('tự refresh khi /auth/me hết hạn thay vì kết thúc phiên', async () => {
    localStorage.setItem(TOKEN_KEY, 'old-token')
    let refreshCount = 0
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url = requestUrl(input)
        if (url.endsWith('/api/auth/refresh')) {
          refreshCount += 1
          return Promise.resolve(mockResponse(200, { token: 'fresh-token' }))
        }
        if (url.endsWith('/api/auth/me')) {
          const headers = (init?.headers ?? {}) as Record<string, string>
          return Promise.resolve(
            headers.Authorization === 'Bearer fresh-token'
              ? mockResponse(200, { user: { id: 'user-employee' } })
              : mockResponse(401, { error: 'INVALID_TOKEN' }),
          )
        }
        return Promise.resolve(mockResponse(500, { error: 'UNEXPECTED' }))
      }),
    )

    const result = await apiRequest<{ user: { id: string } }>('/auth/me')

    expect(result).toEqual({ user: { id: 'user-employee' } })
    expect(refreshCount).toBe(1)
    expect(localStorage.getItem(TOKEN_KEY)).toBe('fresh-token')
  })

  it('gộp nhiều request hết hạn đồng thời vào một lần refresh', async () => {
    localStorage.setItem(TOKEN_KEY, 'old-token')
    let refreshCount = 0
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL, init?: RequestInit) => {
        const url = requestUrl(input)
        if (url.endsWith('/api/auth/refresh')) {
          refreshCount += 1
          return new Promise((resolve) =>
            setTimeout(() => resolve(mockResponse(200, { token: 'fresh-token' })), 10),
          )
        }
        const headers = (init?.headers ?? {}) as Record<string, string>
        return Promise.resolve(
          headers.Authorization === 'Bearer fresh-token'
            ? mockResponse(200, { data: 'ok' })
            : mockResponse(401, { error: 'EXPIRED' }),
        )
      }),
    )

    const [first, second] = await Promise.all([
      apiRequest<{ data: string }>('/notifications'),
      apiRequest<{ data: string }>('/notifications'),
    ])

    expect(first).toEqual({ data: 'ok' })
    expect(second).toEqual({ data: 'ok' })
    expect(refreshCount).toBe(1)
  })

  it('không xóa token mới khi refresh thất bại do tab khác vừa đăng nhập', async () => {
    localStorage.setItem(TOKEN_KEY, 'old-token')
    const expiredEvents: string[] = []
    const onExpired = () => expiredEvents.push('expired')
    window.addEventListener('mylan-connect:auth-expired', onExpired)
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) => {
        if (requestUrl(input).endsWith('/api/auth/refresh')) {
          localStorage.setItem(TOKEN_KEY, 'new-token')
          return Promise.resolve(mockResponse(401, { error: 'INVALID_REFRESH_TOKEN' }))
        }
        return Promise.resolve(mockResponse(401, { error: 'EXPIRED' }))
      }),
    )

    await expect(apiRequest('/notifications')).rejects.toThrow()
    expect(localStorage.getItem(TOKEN_KEY)).toBe('new-token')
    expect(expiredEvents).not.toContain('expired')
    window.removeEventListener('mylan-connect:auth-expired', onExpired)
  })

  it('lưu token mới và chuyển user từ response refresh tới listener', async () => {
    localStorage.setItem(TOKEN_KEY, 'old-token')
    const received: unknown[] = []
    const unsubscribe = setSessionRefreshListener((user) => received.push(user))
    const refreshedUser = {
      id: 'user-employee',
      employeeId: 'ML-2022-084',
      fullName: 'Nguyễn Minh Anh',
      email: 'minhanh@mylan.vn',
      department: 'Ban Chuyển đổi số',
      jobTitle: 'Product Designer',
      site: 'KCN Long Đức, Trà Vinh',
      roles: ['EMPLOYEE', 'HR'],
      completedOnboarding: true,
    }
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) => {
        const url = requestUrl(input)
        if (url.endsWith('/api/auth/refresh'))
          return Promise.resolve(mockResponse(200, { token: 'fresh-token', user: refreshedUser }))
        if (url.endsWith('/api/notifications'))
          return Promise.resolve(
            mockResponse(localStorage.getItem(TOKEN_KEY) === 'fresh-token' ? 200 : 401, {
              data: 'ok',
            }),
          )
        return Promise.resolve(mockResponse(200, { data: 'ok' }))
      }),
    )

    try {
      const result = await apiRequest<{ data: string }>('/notifications')
      expect(result).toEqual({ data: 'ok' })
      expect(localStorage.getItem(TOKEN_KEY)).toBe('fresh-token')
      expect(received).toEqual([refreshedUser])
    } finally {
      unsubscribe()
    }
  })
})
