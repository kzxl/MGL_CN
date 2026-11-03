import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import type * as ApiClient from '@/lib/api-client'

vi.mock('@/lib/api-client', async (importOriginal) => {
  const actual = await importOriginal<typeof ApiClient>()
  return { ...actual, isApiMode: () => true }
})

import { AppRoutes } from '@/app/router'
import { clearSession } from '@/features/auth/auth-storage'
import { resetEventService, setEventService } from '@/features/events/event-service'
import { mockEventService } from '@/features/events/mock-event-service'
import { renderWithProviders } from '@/test/utils'

afterEach(() => {
  resetEventService()
  clearSession()
  vi.unstubAllGlobals()
})

describe('Danh sách chờ ở chế độ API', () => {
  it('sự kiện đầy chỗ hiển thị CTA "Đã hết chỗ" bị khóa và không gửi đăng ký', async () => {
    setEventService(mockEventService)
    const fetchMock = vi.fn((_url: string | URL | Request, _init?: RequestInit) =>
      Promise.resolve(
        new Response('{}', { status: 200, headers: { 'Content-Type': 'application/json' } }),
      ),
    )
    vi.stubGlobal('fetch', fetchMock)

    renderWithProviders(<AppRoutes />, { route: '/events/my-lan-green-day-2026', authed: true })
    expect(
      await screen.findByRole('heading', { level: 1, name: /Green Day/ }, { timeout: 4000 }),
    ).toBeInTheDocument()

    const ctas = screen.getAllByRole('button', { name: 'Đã hết chỗ' })
    expect(ctas.length).toBeGreaterThan(0)
    for (const cta of ctas) expect(cta).toBeDisabled()

    await userEvent.click(ctas[0])
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    const requestedUrls = fetchMock.mock.calls.map(([url]) =>
      typeof url === 'string' ? url : url instanceof URL ? url.href : url.url,
    )
    expect(requestedUrls.some((url) => url.includes('/register'))).toBe(false)
  })
})
