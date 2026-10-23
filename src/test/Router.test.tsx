import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { AppRoutes } from '@/app/router'
import { clearSession } from '@/features/auth/auth-storage'
import { renderWithProviders } from '@/test/utils'

afterEach(() => {
  clearSession()
})

describe('Router skeleton', () => {
  it('hiển thị trang Khám phá sự kiện thật cho /events (đã đăng nhập + onboarding)', async () => {
    renderWithProviders(<AppRoutes />, { route: '/events', authed: true })

    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: 'Khám phá sự kiện & hoạt động' },
        { timeout: 4000 },
      ),
    ).toBeInTheDocument()
    // Không còn là placeholder nữa
    expect(screen.queryByText('Sẽ triển khai ở milestone sau')).not.toBeInTheDocument()
  })

  it('hiển thị PlaceholderPage cho route admin khi có quyền (KHÔNG — employee bị từ chối)', () => {
    // Mock user chỉ có EMPLOYEE: admin route bị chặn
    renderWithProviders(<AppRoutes />, { route: '/admin/events/new', authed: true })
    expect(
      screen.getByRole('heading', { level: 1, name: 'Không có quyền truy cập' }),
    ).toBeInTheDocument()
  })

  it('hiển thị NotFoundPage cho route không tồn tại', () => {
    renderWithProviders(<AppRoutes />, { route: '/khong-ton-tai' })
    expect(
      screen.getByRole('heading', { level: 1, name: 'Không tìm thấy trang' }),
    ).toBeInTheDocument()
  })
})
