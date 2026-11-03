import { fireEvent, screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { AppRoutes } from '@/app/router'
import { AUTH_STORAGE_KEY, clearSession } from '@/features/auth/auth-storage'
import { renderWithProviders } from '@/test/utils'

afterEach(() => {
  clearSession()
  window.localStorage.removeItem('mylan-connect:sidebar:desktop:v1')
})

function getDesktopHeader(container: HTMLElement): HTMLElement {
  const header = [...container.querySelectorAll('header')].find(
    (element) => element.getAttribute('aria-label') === 'Thanh công cụ desktop',
  )
  if (!header) throw new Error('Không tìm thấy desktop header')
  return header
}

describe('Employee shell — desktop header', () => {
  it('có search/notification/profile links trỏ đúng route', () => {
    const { container } = renderWithProviders(<AppRoutes />, { route: '/', authed: true })
    const header = getDesktopHeader(container)

    const search = within(header).getByRole('link', { name: 'Tìm kiếm toàn cục' })
    expect(search).toHaveAttribute('href', '/search')

    const notifications = within(header).getByRole('link', {
      name: 'Trung tâm thông báo, có thông báo chưa đọc',
    })
    expect(notifications).toHaveAttribute('href', '/notifications')

    // Profile summary mở menu (button), menu có item hồ sơ
    const profileButton = within(header).getByRole('button', { name: 'Menu tài khoản cá nhân' })
    expect(profileButton).toHaveAttribute('aria-expanded', 'false')
    fireEvent.click(profileButton)
    expect(within(header).getByRole('menuitem', { name: 'Hồ sơ cá nhân' })).toHaveAttribute(
      'href',
      '/profile',
    )
  })

  it('hiển thị tên từ AuthContext, không hard-code ở nhiều nơi', () => {
    const { container } = renderWithProviders(<AppRoutes />, { route: '/', authed: true })
    const header = getDesktopHeader(container)

    expect(header).toHaveTextContent('Nguyễn Minh Anh')
    expect(header).toHaveTextContent('Product Designer')
  })

  it('ẩn/hiện danh mục và ghi nhớ trạng thái trên desktop', () => {
    renderWithProviders(<AppRoutes />, { route: '/', authed: true })
    const hideButton = screen.getByRole('button', { name: 'Ẩn danh mục' })
    expect(hideButton).toHaveAttribute('aria-expanded', 'true')
    const sidebar = document.getElementById('employee-sidebar')
    if (!sidebar) throw new Error('Không tìm thấy sidebar nhân viên')
    expect(sidebar.className).toContain('lg:flex')

    fireEvent.click(hideButton)
    const showButton = screen.getByRole('button', { name: 'Mở danh mục' })
    expect(showButton).toHaveAttribute('aria-expanded', 'false')
    expect(sidebar.className).toContain('lg:hidden')
    expect(window.localStorage.getItem('mylan-connect:sidebar:desktop:v1')).toBe('closed')

    fireEvent.click(showButton)
    expect(screen.getByRole('button', { name: 'Ẩn danh mục' })).toHaveAttribute(
      'aria-expanded',
      'true',
    )
    expect(sidebar.className).toContain('lg:flex')
    expect(window.localStorage.getItem('mylan-connect:sidebar:desktop:v1')).toBe('open')
  })

  it('không có interactive element lồng nhau trong shell', () => {
    const { container } = renderWithProviders(<AppRoutes />, { route: '/', authed: true })

    expect(container.querySelector('a button')).toBeNull()
    expect(container.querySelector('a a')).toBeNull()
    expect(container.querySelector('button button')).toBeNull()
    expect(container.querySelector('button a')).toBeNull()
  })
})

describe('Employee shell — thứ tự danh mục', () => {
  it('sắp xếp sidebar theo nhóm và ẩn mục quản lý CLB với nhân viên thường', () => {
    renderWithProviders(<AppRoutes />, { route: '/', authed: true })
    const nav = screen.getByRole('navigation', { name: 'Các mục chính' })
    const labels = within(nav)
      .getAllByRole('link')
      .map((link) => link.textContent?.trim())
    expect(labels).toEqual([
      'Trang chủ',
      'Tìm kiếm',
      'Sự kiện',
      'Giải đấu',
      'Câu lạc bộ',
      'Thống kê CLB',
      'Cộng đồng',
      'Lịch của tôi',
      'Vé của tôi',
      'Hội MHC',
      'Thông báo',
      'Hồ sơ',
    ])
    expect(within(nav).getAllByRole('separator')).toHaveLength(2)
  })

  it('trưởng CLB thấy mục Quản lý CLB đúng vị trí trong nhóm hoạt động', () => {
    renderWithProviders(<AppRoutes />, { route: '/', authed: 'club-leader' })
    const nav = screen.getByRole('navigation', { name: 'Các mục chính' })
    const labels = within(nav)
      .getAllByRole('link')
      .map((link) => link.textContent?.trim())
    expect(labels.indexOf('Quản lý CLB của tôi')).toBeGreaterThan(labels.indexOf('Vé của tôi'))
    expect(labels.indexOf('Quản lý CLB của tôi')).toBeLessThan(labels.indexOf('Hội MHC'))
  })
})

describe('Employee shell — mobile drawer', () => {
  it('mở drawer danh mục và đóng khi chọn một mục', () => {
    renderWithProviders(<AppRoutes />, { route: '/', authed: true })
    const sidebar = document.getElementById('employee-sidebar')
    if (!sidebar) throw new Error('Không tìm thấy sidebar nhân viên')
    expect(sidebar.className).toContain('max-lg:hidden')

    fireEvent.click(screen.getByRole('button', { name: 'Mở menu danh mục' }))
    expect(sidebar.className).toContain('max-lg:flex')
    expect(sidebar.className).not.toContain('max-lg:hidden')

    fireEvent.click(within(sidebar).getByRole('link', { name: 'Sự kiện' }))
    expect(sidebar.className).toContain('max-lg:hidden')
  })
})

describe('Employee shell — logout', () => {
  it('logout xóa session và về /login', () => {
    renderWithProviders(<AppRoutes />, { route: '/', authed: true })

    // Nút Đăng xuất ở sidebar cuối (desktop)
    const logoutButtons = screen.getAllByRole('button', { name: 'Đăng xuất' })
    fireEvent.click(logoutButtons[logoutButtons.length - 1])

    expect(window.localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull()
    expect(
      screen.getByRole('heading', { level: 1, name: /Chào mừng bạn về với ngôi nhà chung/ }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Trang chủ nhân viên' })).not.toBeInTheDocument()
  })

  it('logout từ menu profile desktop cũng hoạt động', () => {
    renderWithProviders(<AppRoutes />, { route: '/', authed: true })

    fireEvent.click(screen.getByRole('button', { name: 'Menu tài khoản cá nhân' }))
    fireEvent.click(screen.getByRole('menuitem', { name: 'Đăng xuất' }))

    expect(window.localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull()
    expect(
      screen.getByRole('heading', { level: 1, name: /Chào mừng bạn về với ngôi nhà chung/ }),
    ).toBeInTheDocument()
  })
})

describe('Employee shell — truy cập chung', () => {
  it('shell chỉ render sau khi đăng nhập + onboarding', () => {
    renderWithProviders(<AppRoutes />, { route: '/' })

    // Chưa đăng nhập → không thấy shell
    expect(screen.queryByRole('navigation', { name: 'Điều hướng chính' })).not.toBeInTheDocument()
    expect(
      screen.queryByRole('navigation', { name: 'Điều hướng nhân viên' }),
    ).not.toBeInTheDocument()
  })
})
