import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'

import { AppRoutes } from '@/app/router'
import { clearSession } from '@/features/auth/auth-storage'
import { renderWithProviders } from '@/test/utils'

afterEach(() => clearSession())

describe('Search — tìm kiếm toàn cục', () => {
  it('direct URL query trả về sự kiện, CLB, đồng nghiệp và bài viết liên quan', async () => {
    renderWithProviders(<AppRoutes />, { route: '/search?q=cầu%20lông', authed: true })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Tìm kiếm toàn cục' }),
    ).toBeInTheDocument()
    expect(screen.getByText(/kết quả cho từ khóa “cầu lông”/)).toBeInTheDocument()
    expect(screen.getAllByText(/Giải cầu lông Mỹ Lan Open 2026/).length).toBeGreaterThan(0)
    expect(screen.getByRole('link', { name: /CLB Cầu lông Chiến Binh/ })).toHaveAttribute(
      'href',
      '/clubs/cau-long-chien-binh',
    )
    expect(screen.getByText('Nguyễn Hoàng Phúc')).toBeInTheDocument()
  })

  it('submit từ khóa mới cập nhật kết quả và hỗ trợ lọc loại nội dung', async () => {
    renderWithProviders(<AppRoutes />, { route: '/search', authed: true })
    await screen.findByRole('heading', { level: 1, name: 'Tìm kiếm toàn cục' })

    await userEvent.type(screen.getByRole('searchbox', { name: 'Từ khóa tìm kiếm' }), 'sách')
    await userEvent.click(screen.getByRole('button', { name: 'Tìm kiếm' }))
    expect(
      (await screen.findAllByRole('link', { name: /CLB Sách & Trà Mỹ Lan/ })).length,
    ).toBeGreaterThan(0)

    await userEvent.click(screen.getByRole('button', { name: /^Câu lạc bộ/ }))
    expect(screen.getByRole('heading', { name: 'Câu lạc bộ' })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { name: 'Sự kiện & Giải đấu' })).not.toBeInTheDocument()
  })

  it('trạng thái không kết quả có hướng dẫn rõ ràng', async () => {
    renderWithProviders(<AppRoutes />, { route: '/search?q=khong-co-du-lieu-xyz', authed: true })
    expect(
      await screen.findByRole('heading', { name: 'Chưa tìm thấy kết quả' }),
    ).toBeInTheDocument()
  })
})
