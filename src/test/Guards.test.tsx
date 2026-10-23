import { act, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AppRoutes } from '@/app/router'
import { clearSession } from '@/features/auth/auth-storage'
import { renderWithProviders } from '@/test/utils'

afterEach(() => {
  vi.useRealTimers()
  clearSession()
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
      await screen.findByRole('heading', { level: 1, name: /Chào buổi sáng, Minh Anh/ }),
    ).toBeInTheDocument()
    // Không quay lại /login
    expect(
      screen.queryByRole('heading', { name: /Chào mừng bạn về với ngôi nhà chung/ }),
    ).not.toBeInTheDocument()
  })

  it('unauthenticated → login → giữ route dự định sau khi onboarding xong', async () => {
    vi.useFakeTimers()
    // Bắt đầu tại /events chưa đăng nhập
    renderWithProviders(<AppRoutes />, { route: '/events' })

    // Đăng nhập SSO
    fireEvent.click(screen.getByRole('button', { name: /Tài khoản Tập đoàn Mỹ Lan/ }))
    await act(async () => {
      vi.advanceTimersByTime(1000)
      await Promise.resolve()
    })

    // Chưa onboarding → onboarding, hoàn tất nhanh bằng nút bỏ qua
    expect(
      screen.getByRole('heading', { level: 1, name: /Chào mừng bạn đến với Mỹ Lan Connect/ }),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Bỏ qua thiết lập/ }))

    // Quay lại route dự định là /events — trang thật (h1 render đồng bộ, không phụ thuộc query)
    expect(
      screen.getByRole('heading', { level: 1, name: 'Khám phá sự kiện & hoạt động' }),
    ).toBeInTheDocument()
  })
})
