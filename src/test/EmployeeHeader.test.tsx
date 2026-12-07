import { fireEvent, screen } from '@testing-library/react'
import { describe, expect, it, vi } from 'vitest'

import { EmployeeHeader } from '@/components/layout/EmployeeHeader'
import { renderWithProviders } from '@/test/utils'

describe('EmployeeHeader', () => {
  it('link tìm kiếm trỏ tới /search', () => {
    renderWithProviders(<EmployeeHeader />)
    const searchLink = screen.getByRole('link', { name: 'Tìm kiếm toàn cục' })
    expect(searchLink).toHaveAttribute('href', '/search')
  })

  it('nút thông báo mở panel thay vì điều hướng', () => {
    const onOpenNotifications = vi.fn()
    renderWithProviders(
      <EmployeeHeader onOpenNotifications={onOpenNotifications} unreadCount={3} />,
    )
    fireEvent.click(screen.getByRole('button', { name: /Thông báo/ }))
    expect(onOpenNotifications).toHaveBeenCalledTimes(1)
  })

  it('link hồ sơ trỏ tới /profile', () => {
    renderWithProviders(<EmployeeHeader />)
    const profileLink = screen.getByRole('link', { name: 'Hồ sơ cá nhân' })
    expect(profileLink).toHaveAttribute('href', '/profile')
  })

  it('nút menu mở drawer danh mục', () => {
    const onOpenSidebar = vi.fn()
    renderWithProviders(<EmployeeHeader onOpenSidebar={onOpenSidebar} />)
    fireEvent.click(screen.getByRole('button', { name: 'Mở menu danh mục' }))
    expect(onOpenSidebar).toHaveBeenCalledTimes(1)
  })

  it('không có button nằm bên trong link', () => {
    const { container } = renderWithProviders(<EmployeeHeader />)
    expect(container.querySelector('a button')).toBeNull()
    // Cũng không có cấu trúc link lồng nhau
    expect(container.querySelector('a a')).toBeNull()
  })

  it('mọi interactive element trong nav đều có accessible name', () => {
    renderWithProviders(<EmployeeHeader />)
    const links = screen.getByRole('navigation', { name: 'Hành động nhanh' }).querySelectorAll('a')
    expect(links.length).toBeGreaterThan(0)
    for (const link of links) {
      const name = link.getAttribute('aria-label') ?? link.textContent?.trim() ?? ''
      expect(name.length).toBeGreaterThan(0)
    }
  })
})
