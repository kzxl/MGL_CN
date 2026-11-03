import userEvent from '@testing-library/user-event'
import { screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AppRoutes } from '@/app/router'
import { renderWithProviders } from '@/test/utils'

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] })
  // 03:00Z = 10:00 ngày 28/10/2026 theo giờ Việt Nam.
  vi.setSystemTime(new Date('2026-10-28T03:00:00Z'))
})

afterEach(() => {
  vi.useRealTimers()
})

describe('Personal calendar', () => {
  it('hiển thị lịch tháng và lọc lịch CLB', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AppRoutes />, { route: '/calendar', authed: true })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Lịch của tôi' }, { timeout: 4000 }),
    ).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Tháng 10, 2026' })).toBeInTheDocument()
    await user.click(screen.getByRole('button', { name: 'CLB & MHC' }))
    expect(screen.getAllByText(/CLB Cầu lông Chiến Binh/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Họp Hội MHC tháng 10\/2026/).length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Tập ngoài CLB: Đi bộ nhanh/).length).toBeGreaterThan(0)
    expect(screen.queryByText(/Giải cầu lông Mỹ Lan Open 2026/)).not.toBeInTheDocument()
  })

  it('cho phép chuyển tháng', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AppRoutes />, { route: '/calendar', authed: true })
    await screen.findByRole('heading', { level: 1, name: 'Lịch của tôi' }, { timeout: 4000 })
    await user.click(screen.getByRole('button', { name: 'Tháng sau' }))
    expect(screen.getByRole('heading', { name: 'Tháng 11, 2026' })).toBeInTheDocument()
  })

  it('nút Hôm nay quay về tháng hiện tại và đánh dấu đúng ngày hôm nay', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AppRoutes />, { route: '/calendar', authed: true })
    await screen.findByRole('heading', { level: 1, name: 'Lịch của tôi' }, { timeout: 4000 })

    expect(screen.getByText('28', { selector: 'span.bg-primary' })).toBeInTheDocument()
    expect(screen.queryByText('27', { selector: 'span.bg-primary' })).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Tháng sau' }))
    expect(screen.getByRole('heading', { name: 'Tháng 11, 2026' })).toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Hôm nay' }))
    expect(screen.getByRole('heading', { name: 'Tháng 10, 2026' })).toBeInTheDocument()
    expect(screen.getByText('28', { selector: 'span.bg-primary' })).toBeInTheDocument()
  })
})
