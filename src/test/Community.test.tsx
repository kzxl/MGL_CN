import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'

import { AppRoutes } from '@/app/router'
import { clearSession } from '@/features/auth/auth-storage'
import { clearCommunityStorage } from '@/features/community'
import { renderWithProviders } from '@/test/utils'

afterEach(() => {
  clearCommunityStorage()
  clearSession()
})

describe('Community — feed và tương tác nội bộ', () => {
  it('render feed cộng đồng với nội dung và điều hướng CLB', async () => {
    renderWithProviders(<AppRoutes />, { route: '/community', authed: true })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Cộng đồng & Kỷ niệm' }),
    ).toBeInTheDocument()
    expect(
      await screen.findByRole('heading', { name: /Hành trình 48 giờ tại Rừng ngập mặn/ }),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Mỹ Lan Green Life' })).toHaveAttribute(
      'href',
      '/clubs/green-life',
    )
  })

  it('lọc riêng bài Lời cảm ơn', async () => {
    renderWithProviders(<AppRoutes />, { route: '/community', authed: true })
    await screen.findByRole('heading', { level: 1, name: 'Cộng đồng & Kỷ niệm' })

    await userEvent.click(screen.getByRole('button', { name: 'Lời cảm ơn' }))

    expect(
      await screen.findByRole('heading', { name: /Lời cảm ơn gửi đến Bác Nguyễn Văn Tám/ }),
    ).toBeInTheDocument()
    expect(
      screen.queryByRole('heading', { name: /Hành trình 48 giờ tại Rừng ngập mặn/ }),
    ).not.toBeInTheDocument()
  })

  it('tạo bài mới và giữ lại sau khi query tải lại', async () => {
    renderWithProviders(<AppRoutes />, { route: '/community', authed: true })
    await screen.findByRole('heading', { level: 1, name: 'Cộng đồng & Kỷ niệm' })

    await userEvent.click(screen.getByRole('button', { name: 'Đăng bài viết' }))
    await userEvent.type(
      screen.getByLabelText('Tạo bài viết mới'),
      'Hôm nay đội thiết kế vừa hoàn thành buổi chia sẻ rất hữu ích.',
    )
    await userEvent.click(screen.getByRole('button', { name: 'Đăng bài' }))

    expect(
      await screen.findByText('Hôm nay đội thiết kế vừa hoàn thành buổi chia sẻ rất hữu ích.'),
    ).toBeInTheDocument()
    expect(screen.getAllByText('Nguyễn Minh Anh').length).toBeGreaterThan(0)
  })

  it('thích và bình luận cập nhật số liệu bài viết', async () => {
    renderWithProviders(<AppRoutes />, { route: '/community', authed: true })
    const heading = await screen.findByRole('heading', {
      name: /Hành trình 48 giờ tại Rừng ngập mặn/,
    })
    const article = heading.closest('article')
    expect(article).not.toBeNull()
    const scoped = within(article as HTMLElement)

    await userEvent.click(scoped.getByRole('button', { name: '91 thích' }))
    await waitFor(() =>
      expect(scoped.getByRole('button', { name: '92 thích' })).toHaveAttribute(
        'aria-pressed',
        'true',
      ),
    )

    await userEvent.click(scoped.getByRole('button', { name: '18 bình luận' }))
    await userEvent.type(
      scoped.getByLabelText(/Bình luận với tư cách Nguyễn Minh Anh/),
      'Cảm ơn đội Green Life!',
    )
    await userEvent.click(scoped.getByRole('button', { name: 'Gửi bình luận' }))

    expect(await screen.findByText('Cảm ơn đội Green Life!')).toBeInTheDocument()
    await waitFor(() =>
      expect(scoped.getByRole('button', { name: '19 bình luận' })).toBeInTheDocument(),
    )
  })
})
