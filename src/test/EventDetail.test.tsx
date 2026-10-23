import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AppRoutes } from '@/app/router'
import { clearSession } from '@/features/auth/auth-storage'
import { clearRegistrations } from '@/features/events/registration'
import { resetEventService } from '@/features/events/event-service'
import { renderWithProviders } from '@/test/utils'

const GAMES_ID = 'hoi-thao-my-lan-games-2026'

function renderDetail(id = GAMES_ID) {
  return renderWithProviders(<AppRoutes />, { route: `/events/${id}`, authed: true })
}

afterEach(() => {
  resetEventService()
  clearSession()
  clearRegistrations()
  vi.restoreAllMocks()
})

describe('EventDetail — render', () => {
  it('render đúng sự kiện theo id', async () => {
    renderDetail()

    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: /Hội thao Mỹ Lan Games 2026/ },
        { timeout: 4000 },
      ),
    ).toBeInTheDocument()
    expect(
      await screen.findByRole('heading', { name: 'Lịch trình' }, { timeout: 4000 }),
    ).toBeInTheDocument()
    // Tên chủ trì xuất hiện ở avatar stack (sr-only) và contact — chấp nhận nhiều match
    expect(screen.getAllByText('Lê Hữu Phước').length).toBeGreaterThan(0)
    // Sức chứa: 200 - 155 = 45
    expect(screen.getByText('Còn 45/200 suất')).toBeInTheDocument()
    // Có section giải thưởng (dữ liệu có prizes)
    expect(
      screen.getByRole('heading', { name: 'Cơ cấu giải thưởng & Vinh danh' }),
    ).toBeInTheDocument()
  })

  it('event id không tồn tại → trạng thái not-found riêng của sự kiện', async () => {
    renderDetail('khong-ton-tai')

    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: 'Không tìm thấy sự kiện' },
        { timeout: 4000 },
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Quay lại danh sách sự kiện' })).toHaveAttribute(
      'href',
      '/events',
    )
  })

  it('không có interactive element lồng nhau', async () => {
    const { container } = renderDetail()

    await screen.findByRole(
      'heading',
      { level: 1, name: /Hội thao Mỹ Lan Games 2026/ },
      { timeout: 4000 },
    )

    expect(container.querySelector('a button')).toBeNull()
    expect(container.querySelector('a a')).toBeNull()
    expect(container.querySelector('button a')).toBeNull()
    expect(container.querySelector('button button')).toBeNull()
  })
})

describe('EventDetail — save & share', () => {
  it('bookmark toggle đổi aria-pressed và hiện toast xác nhận', async () => {
    renderDetail()
    await screen.findByRole(
      'heading',
      { level: 1, name: /Hội thao Mỹ Lan Games 2026/ },
      { timeout: 4000 },
    )

    const saveButton = screen.getByRole('button', { name: 'Lưu sự kiện' })
    expect(saveButton).toHaveAttribute('aria-pressed', 'false')

    await userEvent.click(saveButton)

    expect(saveButton).toHaveAttribute('aria-pressed', 'true')
    expect(await screen.findByText('Đã lưu sự kiện vào danh sách yêu thích.')).toBeInTheDocument()

    // Bấm lần nữa → bỏ lưu
    await userEvent.click(saveButton)
    expect(saveButton).toHaveAttribute('aria-pressed', 'false')
  })

  it('share fallback: không có Web Share API → copy URL bằng Clipboard và toast', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', {
      value: { writeText },
      configurable: true,
    })

    renderDetail()
    await screen.findByRole(
      'heading',
      { level: 1, name: /Hội thao Mỹ Lan Games 2026/ },
      { timeout: 4000 },
    )

    await userEvent.click(screen.getByRole('button', { name: 'Chia sẻ' }))

    expect(
      await screen.findByText(
        'Đã sao chép liên kết chia sẻ vào bộ nhớ tạm.',
        {},
        { timeout: 4000 },
      ),
    ).toBeInTheDocument()
    expect(writeText).toHaveBeenCalledTimes(1)
  })
})

describe('EventDetail — CTA mở registration sheet (Milestone 4)', () => {
  it('bấm CTA mở sheet đăng ký — không còn toast placeholder, chưa tạo registration state', async () => {
    renderDetail()
    await screen.findByRole(
      'heading',
      { level: 1, name: /Hội thao Mỹ Lan Games 2026/ },
      { timeout: 4000 },
    )

    const ctas = screen.getAllByRole('button', { name: 'Đăng ký tham gia' })
    expect(ctas.length).toBeGreaterThan(0)

    await userEvent.click(ctas[0])

    // Sheet đăng ký mở ra với dialog semantics (ResponsiveSheet — Radix Dialog)
    const dialog = await screen.findByRole(
      'dialog',
      { name: 'Xác nhận đăng ký tham dự' },
      { timeout: 4000 },
    )
    expect(dialog).toHaveAttribute('aria-labelledby')

    // Đóng sheet — chưa tạo registration record nào
    await userEvent.click(screen.getByRole('button', { name: 'Đóng' }))
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
    // Trạng thái sự kiện không đổi — vẫn "Đang mở đăng ký", sức chứa giữ nguyên
    expect(screen.getAllByText('Đang mở đăng ký').length).toBeGreaterThan(0)
    expect(screen.getAllByText('Còn 45/200 suất').length).toBeGreaterThan(0)
  })

  it('sự kiện đã đăng ký → CTA chuyển thành link "Xem vé của tôi"', async () => {
    renderDetail('giai-cau-long-my-lan-open-2026')
    await screen.findByRole(
      'heading',
      { level: 1, name: /Giải cầu lông Mỹ Lan Open 2026/ },
      { timeout: 4000 },
    )

    // Seed registrationStatus = REGISTERED → không còn nút Đăng ký
    expect(screen.queryByRole('button', { name: 'Đăng ký tham gia' })).not.toBeInTheDocument()
    const ticketLinks = screen.getAllByRole('link', { name: /Xem vé của tôi/ })
    expect(ticketLinks.length).toBeGreaterThan(0)
    expect(ticketLinks.every((link) => link.getAttribute('href') === '/my-tickets')).toBe(true)
  })
})
