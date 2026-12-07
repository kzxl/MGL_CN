import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'

import { AppRoutes } from '@/app/router'
import { clearSession } from '@/features/auth/auth-storage'
import { clearEngagementStorage } from '@/features/engagement'
import { renderWithProviders } from '@/test/utils'

afterEach(() => {
  clearEngagementStorage()
  clearSession()
})

describe('Notifications — đọc và lọc', () => {
  it('mở panel bên phải từ nút chuông, lọc và đánh dấu đã đọc tất cả', async () => {
    renderWithProviders(<AppRoutes />, { route: '/', authed: true })

    const bells = await screen.findAllByRole('button', { name: /Thông báo/ })
    await userEvent.click(bells[0])
    const dialog = await screen.findByRole('dialog', { name: 'Thông báo' })
    expect(within(dialog).getByText(/3 thông báo chưa đọc/)).toBeInTheDocument()

    await userEvent.click(within(dialog).getByRole('button', { name: 'Sự kiện' }))
    expect(
      await within(dialog).findByText(/Nhắc nhở: Họp trù bị Ngày hội Hiến máu/),
    ).toBeInTheDocument()
    expect(within(dialog).queryByText(/Đặng Quốc Bảo đã gửi lời cảm ơn/)).not.toBeInTheDocument()

    await userEvent.click(within(dialog).getByRole('button', { name: /Đọc tất cả/ }))
    await waitFor(() =>
      expect(within(dialog).getByText('Bạn đã đọc hết thông báo')).toBeInTheDocument(),
    )
  })

  it('mục Thông báo ở sidebar cũng mở panel thay vì chuyển trang', async () => {
    renderWithProviders(<AppRoutes />, { route: '/', authed: true })

    const nav = screen.getByRole('navigation', { name: 'Các mục chính' })
    await userEvent.click(within(nav).getByRole('link', { name: 'Thông báo' }))

    expect(await screen.findByRole('dialog', { name: 'Thông báo' })).toBeInTheDocument()
  })

  it('render số chưa đọc và lọc theo Sự kiện', async () => {
    renderWithProviders(<AppRoutes />, { route: '/notifications', authed: true })
    expect(await screen.findByRole('heading', { level: 1, name: 'Thông báo' })).toBeInTheDocument()
    expect(await screen.findByText(/3 thông báo chưa đọc/)).toBeInTheDocument()

    await userEvent.click(screen.getByRole('button', { name: 'Sự kiện' }))
    expect(
      await screen.findByRole('heading', { name: /Họp trù bị Ngày hội Hiến máu/ }),
    ).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: /Đặng Quốc Bảo đã gửi/ })).not.toBeInTheDocument()
  })

  it('đánh dấu tất cả đã đọc cập nhật bộ đếm và trạng thái nút', async () => {
    renderWithProviders(<AppRoutes />, { route: '/notifications', authed: true })
    await screen.findByRole('heading', { level: 1, name: 'Thông báo' })

    const button = screen.getByRole('button', { name: 'Đã đọc tất cả' })
    await userEvent.click(button)

    await waitFor(() => expect(screen.getByText(/0 thông báo chưa đọc/)).toBeInTheDocument())
    expect(button).toBeDisabled()
  })

  it('mở hành động của thông báo đánh dấu riêng thông báo là đã đọc', async () => {
    renderWithProviders(<AppRoutes />, { route: '/notifications', authed: true })
    await screen.findByRole('heading', { level: 1, name: 'Thông báo' })

    const action = await screen.findByRole('link', { name: 'Xem lời cảm ơn' })
    expect(action).toHaveAttribute('href', '/profile#appreciations')
    await userEvent.click(action)
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Nguyễn Minh Anh' }),
    ).toBeInTheDocument()
  })
})
