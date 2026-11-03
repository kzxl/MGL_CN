import { screen, within } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { AppRoutes } from '@/app/router'
import { clearSession } from '@/features/auth/auth-storage'
import { renderWithProviders } from '@/test/utils'

afterEach(() => {
  clearSession()
})

/** Scope query vào bottom navigation mobile để không match nhầm sidebar. */
function getBottomNav() {
  return screen.getByRole('navigation', { name: 'Điều hướng chính' })
}

describe('Bottom navigation active state', () => {
  it('tại /events: link "Khám phá" active, "Trang chủ" không active', () => {
    renderWithProviders(<AppRoutes />, { route: '/events', authed: true })

    const nav = getBottomNav()
    const khamPha = within(nav).getByRole('link', { name: 'Khám phá' })
    const trangChu = within(nav).getByRole('link', { name: 'Trang chủ' })

    expect(khamPha).toHaveAttribute('aria-current', 'page')
    expect(trangChu).not.toHaveAttribute('aria-current')
  })

  it('tại /: link "Trang chủ" active, "Khám phá" không active', () => {
    renderWithProviders(<AppRoutes />, { route: '/', authed: true })

    const nav = getBottomNav()
    expect(within(nav).getByRole('link', { name: 'Trang chủ' })).toHaveAttribute(
      'aria-current',
      'page',
    )
    expect(within(nav).getByRole('link', { name: 'Khám phá' })).not.toHaveAttribute('aria-current')
  })

  it('nhân viên thường thấy lối vào Thống kê CLB ở giao diện chính', async () => {
    renderWithProviders(<AppRoutes />, { route: '/', authed: true })

    const statsLink = await screen.findByRole('link', { name: 'Thống kê CLB' })
    expect(statsLink).toHaveAttribute('href', '/club-stats')
  })

  it('bottom nav có đúng 5 mục thiết kế mobile', () => {
    renderWithProviders(<AppRoutes />, { route: '/', authed: true })

    const nav = getBottomNav()
    const links = within(nav).getAllByRole('link')
    const names = links.map((link) => link.textContent?.trim())
    expect(names).toEqual(['Trang chủ', 'Khám phá', 'Lịch', 'Cộng đồng', 'Cá nhân'])
  })
})
