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

  it('tác giả sửa được bài viết của mình', async () => {
    renderWithProviders(<AppRoutes />, { route: '/community', authed: true })
    await screen.findByRole('heading', { level: 1, name: 'Cộng đồng & Kỷ niệm' })

    await userEvent.click(screen.getByRole('button', { name: 'Đăng bài viết' }))
    const original = 'Nội dung ban đầu cần được chỉnh sửa.'
    await userEvent.type(screen.getByLabelText('Tạo bài viết mới'), original)
    await userEvent.click(screen.getByRole('button', { name: 'Đăng bài' }))
    await waitFor(() => expect(screen.queryByLabelText('Tạo bài viết mới')).not.toBeInTheDocument())

    const article = screen
      .getAllByRole('article')
      .find((element) => within(element).queryByText(original))
    expect(article).toBeDefined()
    await userEvent.click(
      within(article as HTMLElement).getByRole('button', { name: /Sửa bài viết của/ }),
    )

    const editor = await screen.findByLabelText('Chỉnh sửa bài viết')
    const updated = 'Nội dung đã được tác giả cập nhật thành công.'
    await userEvent.clear(editor)
    await userEvent.type(editor, updated)
    await userEvent.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))

    expect(await screen.findByText(updated)).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByText(original)).not.toBeInTheDocument())
    expect(screen.queryByLabelText('Chỉnh sửa bài viết')).not.toBeInTheDocument()
  })

  it('tác giả xóa được bài viết của mình sau khi xác nhận', async () => {
    renderWithProviders(<AppRoutes />, { route: '/community', authed: true })
    await screen.findByRole('heading', { level: 1, name: 'Cộng đồng & Kỷ niệm' })

    await userEvent.click(screen.getByRole('button', { name: 'Đăng bài viết' }))
    const content = 'Bài viết kiểm thử cần xóa khỏi cộng đồng.'
    await userEvent.type(screen.getByLabelText('Tạo bài viết mới'), content)
    await userEvent.click(screen.getByRole('button', { name: 'Đăng bài' }))

    await waitFor(() => expect(screen.queryByLabelText('Tạo bài viết mới')).not.toBeInTheDocument())
    const article = screen
      .getAllByRole('article')
      .find((element) => within(element).queryByText(content))
    expect(article).toBeDefined()
    const scoped = within(article as HTMLElement)
    await userEvent.click(scoped.getByRole('button', { name: /Xóa bài viết của/ }))
    await userEvent.click(await screen.findByRole('button', { name: 'Xóa bài viết' }))

    await waitFor(() => expect(screen.queryByText(content)).not.toBeInTheDocument())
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
