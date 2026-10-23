import userEvent from '@testing-library/user-event'
import { screen } from '@testing-library/react'
import { describe, expect, it } from 'vitest'

import { AppRoutes } from '@/app/router'
import { renderWithProviders } from '@/test/utils'

describe('Personal calendar', () => {
  it('hiển thị lịch tháng và lọc lịch CLB', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AppRoutes />, { route: '/calendar', authed: true })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Lịch của tôi' }, { timeout: 4000 }),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Tháng 10, 2026' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'Sinh hoạt CLB' }))
    expect(screen.getAllByText(/CLB Cầu lông Chiến Binh/).length).toBeGreaterThan(0)
    expect(screen.queryByText(/Giải cầu lông Mỹ Lan Open 2026/)).not.toBeInTheDocument()
  })

  it('cho phép chuyển tháng', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AppRoutes />, { route: '/calendar', authed: true })
    await screen.findByRole('heading', { level: 1, name: 'Lịch của tôi' }, { timeout: 4000 })
    await user.click(screen.getByRole('button', { name: 'Tháng sau' }))
    expect(screen.getByRole('heading', { name: 'Tháng 11, 2026' })).toBeInTheDocument()
  })
})
