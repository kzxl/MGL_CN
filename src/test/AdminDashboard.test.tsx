import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { AppRoutes } from '@/app/router'
import { renderWithProviders } from '@/test/utils'

describe('Admin dashboard', () => {
  it('hiển thị KPI và các hàng đợi cho HR', async () => {
    renderWithProviders(<AppRoutes />, { route: '/admin', authed: 'admin' })

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: 'Tổng quan Văn hóa & Gắn kết Nhân viên',
      }),
    ).toBeInTheDocument()
    expect(screen.getByText('Tỷ lệ tham gia')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Hàng đợi phê duyệt' })).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Biểu đồ xu hướng/ })).toBeInTheDocument()
  })
})
