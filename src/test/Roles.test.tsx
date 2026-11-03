import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'

import { AppRoutes } from '@/app/router'
import { clearSession } from '@/features/auth/auth-storage'
import { renderWithProviders } from '@/test/utils'

afterEach(() => clearSession())

describe('Phân quyền quản trị', () => {
  it('HR xem danh sách tài khoản ở chế độ chỉ đọc', async () => {
    renderWithProviders(<AppRoutes />, { route: '/admin/members', authed: 'admin' })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Thành viên & Phân quyền' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Bạn đang xem ở chế độ chỉ đọc/)).toBeInTheDocument()
    expect(screen.queryByRole('checkbox')).not.toBeInTheDocument()
    expect(screen.getByText('Nguyễn Minh Anh')).toBeInTheDocument()
  })

  it('ADMIN sửa được nhiều vai trò và lưu thay đổi', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AppRoutes />, { route: '/admin/members', authed: 'superadmin' })

    await screen.findByRole('heading', { level: 1, name: 'Thành viên & Phân quyền' })
    const row = screen.getByText('Nguyễn Minh Anh').closest('tr')
    expect(row).not.toBeNull()
    const rowScope = within(row as HTMLElement)
    const hrCheckbox = rowScope.getByRole('checkbox', { name: 'Nhân sự' })
    expect(hrCheckbox).not.toBeChecked()
    await user.click(hrCheckbox)
    expect(hrCheckbox).toBeChecked()
    await user.click(rowScope.getByRole('button', { name: 'Lưu' }))

    expect(await screen.findByText('Đã cập nhật quyền cho Nguyễn Minh Anh.')).toBeInTheDocument()
  })

  it('MHC_MANAGER chỉ vào được khu vực MHC, không vào trang admin khác', async () => {
    renderWithProviders(<AppRoutes />, { route: '/admin/events', authed: 'mhc-only' })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Không có quyền truy cập' }),
    ).toBeInTheDocument()
  })

  it('MHC_MANAGER vẫn mở được /admin/mhc', async () => {
    renderWithProviders(<AppRoutes />, { route: '/admin/mhc', authed: 'mhc-only' })

    expect(await screen.findByRole('heading', { level: 1, name: 'Hội MHC' })).toBeInTheDocument()
  })

  it('HR không mở được API Console (chỉ ADMIN)', async () => {
    renderWithProviders(<AppRoutes />, { route: '/admin/api', authed: 'admin' })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Không có quyền truy cập' }),
    ).toBeInTheDocument()
  })

  it('HR thấy nút tạo kế hoạch và mở được form sự kiện trong giao diện nhân viên', async () => {
    renderWithProviders(<AppRoutes />, { route: '/events', authed: 'admin' })
    const createLink = await screen.findByRole('link', { name: 'Tạo kế hoạch' })
    expect(createLink).toHaveAttribute('href', '/events/new')
  })

  it('nhân viên thường không thấy nút tạo kế hoạch và không vào được /events/new', async () => {
    renderWithProviders(<AppRoutes />, { route: '/events', authed: true })
    await screen.findByRole('heading', { level: 1, name: 'Khám phá sự kiện & hoạt động' })
    expect(screen.queryByRole('link', { name: 'Tạo kế hoạch' })).not.toBeInTheDocument()

    renderWithProviders(<AppRoutes />, { route: '/events/new', authed: true })
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Không có quyền truy cập' }),
    ).toBeInTheDocument()
  })

  it('HR mở được form tạo kế hoạch sự kiện trong giao diện nhân viên', async () => {
    renderWithProviders(<AppRoutes />, { route: '/events/new', authed: 'admin' })
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Tạo kế hoạch sự kiện' }),
    ).toBeInTheDocument()
  })

  it('HR mở được form tạo giải đấu, nhân viên thường bị chặn', async () => {
    renderWithProviders(<AppRoutes />, { route: '/tournaments/new', authed: 'admin' })
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Tạo giải đấu mới' }),
    ).toBeInTheDocument()

    renderWithProviders(<AppRoutes />, { route: '/tournaments/new', authed: true })
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Không có quyền truy cập' }),
    ).toBeInTheDocument()
  })

  it('trưởng CLB mở được form tạo giải CLB', async () => {
    renderWithProviders(<AppRoutes />, { route: '/tournaments/new', authed: 'club-leader' })
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Tạo giải đấu mới' }),
    ).toBeInTheDocument()
  })

  it('CLUB_LEADER mở được màn Quản lý CLB của tôi', async () => {
    renderWithProviders(<AppRoutes />, { route: '/my-club', authed: 'club-leader' })

    expect(
      await screen.findByText(/Quản lý CLB chỉ khả dụng khi ứng dụng kết nối API thật/),
    ).toBeInTheDocument()
  })

  it('HR không mở được màn Quản lý CLB của tôi', async () => {
    renderWithProviders(<AppRoutes />, { route: '/my-club', authed: 'admin' })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Không có quyền truy cập' }),
    ).toBeInTheDocument()
  })

  it('ADMIN không phải trưởng CLB cũng không mở được màn Quản lý CLB', async () => {
    renderWithProviders(<AppRoutes />, { route: '/my-club', authed: 'superadmin' })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Không có quyền truy cập' }),
    ).toBeInTheDocument()
  })

  it('HR thấy lối vào khu quản trị trong sidebar nhân viên', async () => {
    renderWithProviders(<AppRoutes />, { route: '/', authed: 'admin' })

    const adminLink = await screen.findByRole('link', { name: 'Quản trị' })
    expect(adminLink).toHaveAttribute('href', '/admin')
  })

  it('MHC_MANAGER thuần chỉ thấy lối vào quản trị Hội MHC', async () => {
    renderWithProviders(<AppRoutes />, { route: '/', authed: 'mhc-only' })

    const mhcAdminLink = await screen.findByRole('link', { name: 'Quản trị Hội MHC' })
    expect(mhcAdminLink).toHaveAttribute('href', '/admin/mhc')
    expect(screen.queryByRole('link', { name: 'Quản trị' })).not.toBeInTheDocument()
  })

  it('nhân viên thường không thấy lối vào khu quản trị', async () => {
    renderWithProviders(<AppRoutes />, { route: '/', authed: true })
    await screen.findByRole('navigation', { name: 'Các mục chính' })

    expect(screen.queryByRole('link', { name: 'Quản trị' })).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Quản trị Hội MHC' })).not.toBeInTheDocument()
  })
})
