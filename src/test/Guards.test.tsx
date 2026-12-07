import { fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AppRoutes } from '@/app/router'
import { clearSession } from '@/features/auth/auth-storage'
import type { AuthUser } from '@/features/auth/auth-types'
import { renderWithProviders } from '@/test/utils'

const LOGIN_USER: AuthUser = {
  id: 'mlg-mlg00001',
  employeeId: 'MLG00001',
  fullName: 'Nguyễn Văn Test',
  email: 'mlg00001@mylan.local',
  department: 'IT',
  jobTitle: 'Nhân viên',
  site: 'MLG',
  roles: ['EMPLOYEE'],
  completedOnboarding: false,
}

function jsonResponse(status: number, body: unknown): Response {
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

afterEach(() => {
  vi.useRealTimers()
  clearSession()
  localStorage.clear()
  vi.unstubAllGlobals()
  vi.stubEnv('VITE_DATA_SOURCE', 'mock')
})

describe('Route guards', () => {
  it('unauthenticated truy cập protected route → /login', () => {
    renderWithProviders(<AppRoutes />, { route: '/events' })

    expect(
      screen.getByRole('heading', { level: 1, name: /Chào mừng bạn về với ngôi nhà chung/ }),
    ).toBeInTheDocument()
  })

  it('authenticated nhưng chưa onboarding truy cập employee route → /onboarding', () => {
    renderWithProviders(<AppRoutes />, { route: '/clubs', authed: 'incomplete' })

    expect(
      screen.getByRole('heading', { level: 1, name: /Chào mừng bạn đến với Mỹ Lan Connect/ }),
    ).toBeInTheDocument()
  })

  it('authenticated + đã onboarding → vào được protected route', async () => {
    renderWithProviders(<AppRoutes />, { route: '/events', authed: true })

    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: 'Khám phá sự kiện & hoạt động' },
        { timeout: 4000 },
      ),
    ).toBeInTheDocument()
  })

  it('employee (EMPLOYEE) truy cập /admin → trang từ chối, không vào dashboard', () => {
    renderWithProviders(<AppRoutes />, { route: '/admin', authed: true })

    expect(
      screen.getByRole('heading', { level: 1, name: 'Không có quyền truy cập' }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Tổng quan HR' })).not.toBeInTheDocument()
    // Không âm thầm cấp quyền: user vẫn chỉ có EMPLOYEE
    expect(screen.getByRole('link', { name: 'Về trang chủ' })).toBeInTheDocument()
  })

  it('authenticated mở /login → chuyển đi, không loop', async () => {
    renderWithProviders(<AppRoutes />, { route: '/login', authed: true })

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /Chào buổi (sáng|chiều|tối), Minh Anh/,
      }),
    ).toBeInTheDocument()
    // Không quay lại /login
    expect(
      screen.queryByRole('heading', { name: /Chào mừng bạn về với ngôi nhà chung/ }),
    ).not.toBeInTheDocument()
  })

  it('unauthenticated → login nội bộ → giữ route dự định sau khi onboarding xong', async () => {
    vi.stubEnv('VITE_DATA_SOURCE', 'api')
    vi.stubGlobal(
      'fetch',
      vi.fn((input: RequestInfo | URL) => {
        expect(requestUrl(input)).toContain('/api/auth/internal-login')
        return Promise.resolve(
          jsonResponse(200, { token: 'app-token', expiresIn: 900, user: LOGIN_USER }),
        )
      }),
    )

    // Bắt đầu tại /events chưa đăng nhập
    renderWithProviders(<AppRoutes />, { route: '/events' })

    fireEvent.change(screen.getByLabelText('Mã nhân viên'), {
      target: { value: 'MLG00001' },
    })
    fireEvent.change(screen.getByLabelText('Mật khẩu'), {
      target: { value: 'test-password' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }))

    // Chưa onboarding → onboarding, hoàn tất nhanh bằng nút bỏ qua
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /Chào mừng bạn đến với Mỹ Lan Connect/,
      }),
    ).toBeInTheDocument()

    // Sau bước xác thực thật, chuyển về mock để onboarding không gọi API.
    vi.stubEnv('VITE_DATA_SOURCE', 'mock')
    fireEvent.click(screen.getByRole('button', { name: /Bỏ qua thiết lập/ }))

    // Quay lại route dự định là /events — trang thật (h1 render đồng bộ)
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Khám phá sự kiện & hoạt động' }),
    ).toBeInTheDocument()
  })
})
