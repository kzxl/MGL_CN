import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { AppRoutes } from '@/app/router'
import { renderWithProviders } from '@/test/utils'

describe('Employee home', () => {
  it('tổng hợp lời chào, lịch, hoạt động và cộng đồng', async () => {
    renderWithProviders(<AppRoutes />, { route: '/', authed: true })

    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: /Chào buổi (sáng|chiều|tối), Minh Anh/ },
        { timeout: 4000 },
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Lịch sắp tới của bạn' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Hoạt động nổi bật' })).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Mới từ cộng đồng' })).toBeInTheDocument()
    expect(screen.getByRole('link', { name: /Xem lịch/ })).toHaveAttribute('href', '/calendar')
  })
})
