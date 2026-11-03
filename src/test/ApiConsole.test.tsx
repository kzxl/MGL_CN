import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'

import { AppRoutes } from '@/app/router'
import { clearSession } from '@/features/auth/auth-storage'
import { renderWithProviders } from '@/test/utils'

afterEach(() => clearSession())

describe('API Console', () => {
  it('hiển thị danh mục endpoint và trạng thái mock', async () => {
    renderWithProviders(<AppRoutes />, { route: '/admin/api', authed: 'superadmin' })

    expect(
      await screen.findByRole('heading', { level: 1, name: /API Console/ }),
    ).toBeInTheDocument()
    expect(screen.getByRole('navigation', { name: 'Danh mục API' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { level: 2, name: 'Health check' })).toBeInTheDocument()
    expect(screen.getAllByText(/Đang chạy.*mock/i).length).toBeGreaterThan(0)
    expect(screen.getByRole('button', { name: /Gửi request/ })).toBeDisabled()
  })

  it('dev console mở được ngay cả khi chưa đăng nhập', async () => {
    renderWithProviders(<AppRoutes />, { route: '/dev/api' })

    expect(
      await screen.findByRole('heading', { level: 1, name: /API Console/ }),
    ).toBeInTheDocument()
    expect(screen.getByText('Bạn chưa đăng nhập')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Đăng nhập' })).toHaveAttribute('href', '/login')
  })

  it('chọn endpoint khác và hiển thị request builder', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AppRoutes />, { route: '/admin/api', authed: 'superadmin' })
    await screen.findByRole('heading', { level: 1, name: /API Console/ })

    await user.click(screen.getByRole('button', { name: /Danh sách sự kiện/ }))
    expect(
      await screen.findByRole('heading', { level: 2, name: 'Danh sách sự kiện' }),
    ).toBeInTheDocument()
    expect(screen.getAllByText('/api/events').length).toBeGreaterThan(0)
    expect(screen.getByText(/Token hiện tại được đính kèm tự động/)).toBeInTheDocument()
  })
})
