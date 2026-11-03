import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'

import { AppRoutes } from '@/app/router'
import { clearSession } from '@/features/auth/auth-storage'
import { clearClubMemberships } from '@/features/clubs'
import { clearEngagementStorage } from '@/features/engagement'
import { clearRegistrations } from '@/features/events/registration'
import { renderWithProviders } from '@/test/utils'

afterEach(() => {
  clearEngagementStorage()
  clearClubMemberships()
  clearRegistrations()
  clearSession()
})

describe('Profile — hồ sơ, thành tích và Lời cảm ơn', () => {
  it('render thông tin AuthContext, thống kê và bức tường tri ân', async () => {
    renderWithProviders(<AppRoutes />, { route: '/profile', authed: true })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Nguyễn Minh Anh' }),
    ).toBeInTheDocument()
    expect(screen.getAllByText('ML-2022-084').length).toBeGreaterThan(0)
    expect(
      screen.getByRole('heading', { name: 'Bức tường Tri ân & Lời cảm ơn' }),
    ).toBeInTheDocument()
    expect(await screen.findByText(/Cảm ơn cháu Minh Anh/)).toBeInTheDocument()
    expect(screen.getByText('Điểm gắn kết')).toBeInTheDocument()
    expect(screen.queryByText('450')).not.toBeInTheDocument()
  })

  it('gửi Lời cảm ơn cho chính hồ sơ demo và cập nhật bức tường', async () => {
    renderWithProviders(<AppRoutes />, { route: '/profile', authed: true })
    await screen.findByRole('heading', { level: 1, name: 'Nguyễn Minh Anh' })

    await userEvent.click(screen.getAllByRole('button', { name: 'Gửi lời cảm ơn' })[0])
    const dialog = await screen.findByRole('dialog', { name: 'Gửi lời cảm ơn' })
    await userEvent.selectOptions(within(dialog).getByLabelText('Người nhận'), 'ML-2022-084')
    await userEvent.type(
      within(dialog).getByLabelText('Lời nhắn'),
      'Cảm ơn bạn đã luôn hỗ trợ đội dự án đúng lúc.',
    )
    await userEvent.click(within(dialog).getByRole('button', { name: 'Gửi lời cảm ơn' }))

    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
    expect(
      await screen.findByText(/Cảm ơn bạn đã luôn hỗ trợ đội dự án đúng lúc/),
    ).toBeInTheDocument()
  })
})
