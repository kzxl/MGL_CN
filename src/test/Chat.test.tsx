import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'

import { AppRoutes } from '@/app/router'
import { clearSession } from '@/features/auth/auth-storage'
import {
  DEFAULT_NAVIGATION_CONFIG,
  NAVIGATION_STORAGE_KEY,
} from '@/features/navigation/navigation-config'
import { renderWithProviders } from '@/test/utils'

afterEach(() => {
  clearSession()
  localStorage.removeItem(NAVIGATION_STORAGE_KEY)
})

describe('MLG Chat', () => {
  it('hiển thị CTA SSO, tải ứng dụng và iframe chat', async () => {
    const { container } = renderWithProviders(<AppRoutes />, { route: '/chat', authed: true })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Trò chuyện nội bộ Mỹ Lan' }),
    ).toBeInTheDocument()

    expect(screen.getAllByRole('link', { name: /Mở Web Chat/ })[0]).toHaveAttribute(
      'href',
      'https://192.168.10.7/sso',
    )
    expect(screen.getByRole('link', { name: /Tải ứng dụng máy tính/ })).toHaveAttribute(
      'href',
      'https://192.168.10.7/download/MLG_Chat_Setup.exe',
    )

    const iframe = container.querySelector('iframe[title="MLG Chat"]')
    expect(iframe).not.toBeNull()
    expect(iframe).toHaveAttribute('src', 'https://192.168.10.7')
    expect(screen.getByRole('button', { name: /Toàn màn hình/ })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Mở tab mới' })).toHaveAttribute(
      'href',
      'https://192.168.10.7',
    )
  })

  it('mở panel Đoạn chat từ nút MLG Chat trên header', async () => {
    const user = userEvent.setup()
    localStorage.setItem(
      NAVIGATION_STORAGE_KEY,
      JSON.stringify(
        DEFAULT_NAVIGATION_CONFIG.map((item) =>
          item.key === 'chat' ? { ...item, visible: true } : item,
        ),
      ),
    )
    renderWithProviders(<AppRoutes />, { route: '/', authed: true })

    const triggers = await screen.findAllByRole('button', { name: 'MLG Chat' })
    await user.click(triggers[0])

    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: 'Đoạn chat' })).toBeInTheDocument()
    expect(within(dialog).getByText(/trạng thái online/i)).toBeInTheDocument()
    expect(dialog.querySelector('iframe[title="MLG Chat"]')).toHaveAttribute(
      'src',
      'https://192.168.10.7',
    )
    expect(within(dialog).getByRole('link', { name: /Mở tab mới/ })).toHaveAttribute(
      'href',
      'https://192.168.10.7/sso',
    )
  })
})
