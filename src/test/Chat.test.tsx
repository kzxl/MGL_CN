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

describe('MLG Club Chat (Native)', () => {
  it('hiển thị màn hình Trò chuyện Câu lạc bộ và trạng thái trống khi chưa tham gia CLB', async () => {
    renderWithProviders(<AppRoutes />, { route: '/chat', authed: true })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Trò chuyện Câu lạc bộ & Hỗ trợ' }),
    ).toBeInTheDocument()
    expect(await screen.findByText('Bạn chưa có nhóm chat CLB nào')).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Khám phá & tham gia CLB/ })).toHaveAttribute(
      'href',
      '/clubs',
    )
  })

  it('mở drawer Nhóm chat CLB từ nút MLG Chat trên header', async () => {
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
    expect(
      within(dialog).getByRole('heading', { name: 'Nhóm chat CLB & Hỗ trợ' }),
    ).toBeInTheDocument()
    expect(within(dialog).getByRole('link', { name: /Mở trang Chat/ })).toHaveAttribute(
      'href',
      '/chat',
    )
  })
})
