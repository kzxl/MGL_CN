import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'

import { AppRoutes } from '@/app/router'
import { clearSession } from '@/features/auth/auth-storage'
import { NAVIGATION_STORAGE_KEY } from '@/features/navigation/navigation-config'
import { renderWithProviders } from '@/test/utils'

afterEach(() => {
  clearSession()
  localStorage.removeItem(NAVIGATION_STORAGE_KEY)
})

describe('Quản lý danh mục', () => {
  it('HR/ADMIN ẩn hiện và lưu cấu hình sidebar', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AppRoutes />, { route: '/admin/navigation', authed: 'admin' })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Quản lý danh mục' }),
    ).toBeInTheDocument()

    const chatSwitch = screen.getByRole('switch', { name: 'Hiển thị MLG Chat' })
    expect(chatSwitch).toHaveAttribute('aria-checked', 'false')
    await user.click(chatSwitch)
    expect(chatSwitch).toHaveAttribute('aria-checked', 'true')

    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
    expect(await screen.findByText('Đã lưu cấu hình danh mục')).toBeInTheDocument()

    const saved = JSON.parse(localStorage.getItem(NAVIGATION_STORAGE_KEY) ?? '[]') as Array<{
      key: string
      visible: boolean
    }>
    expect(saved.find((item) => item.key === 'chat')?.visible).toBe(true)
  })
})
