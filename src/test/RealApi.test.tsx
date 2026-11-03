import { screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { AppRoutes } from '@/app/router'
import { clearSession } from '@/features/auth/auth-storage'
import { renderWithProviders } from '@/test/utils'

afterEach(() => clearSession())

describe('MLG Auth API test', () => {
  it('yêu cầu đăng nhập trước khi mở trang test', async () => {
    renderWithProviders(<AppRoutes />, { route: '/real-api' })

    expect(
      await screen.findByRole('heading', { name: 'Chào mừng bạn về với ngôi nhà chung' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { level: 1, name: /MLG Auth API/ }),
    ).not.toBeInTheDocument()
  })

  it('HR không có ADMIN bị từ chối truy cập', async () => {
    renderWithProviders(<AppRoutes />, { route: '/real-api', authed: 'admin' })

    expect(
      await screen.findByRole('heading', { name: 'Không có quyền truy cập' }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { level: 1, name: /MLG Auth API/ }),
    ).not.toBeInTheDocument()
  })

  it('ADMIN thấy trang test MLG Auth API', async () => {
    renderWithProviders(<AppRoutes />, { route: '/real-api', authed: 'superadmin' })

    expect(
      await screen.findByRole('heading', { level: 1, name: /MLG Auth API/ }),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Đăng nhập API thật' })).toBeInTheDocument()
    expect(screen.getByLabelText('Mã nhân viên (employeeCode)')).toBeInTheDocument()
    expect(screen.getByLabelText('Mật khẩu (passwordHash)')).toBeInTheDocument()
  })
})
