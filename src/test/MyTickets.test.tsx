import { screen, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AppRoutes } from '@/app/router'
import { clearSession } from '@/features/auth/auth-storage'
import { resetEventService } from '@/features/events/event-service'
import {
  buildQrPayload,
  clearRegistrations,
  getRegistrationService,
  loadRegistrations,
  resetRegistrationService,
  saveRegistrations,
  setMockRegistrationServiceError,
} from '@/features/events/registration'
import type { EventRegistration } from '@/features/events/registration'
import { renderWithProviders } from '@/test/utils'

const GAMES_ID = 'hoi-thao-my-lan-games-2026'

afterEach(() => {
  resetEventService()
  resetRegistrationService()
  setMockRegistrationServiceError(false)
  clearRegistrations()
  clearSession()
  vi.restoreAllMocks()
})

function makeRecord(overrides: Partial<EventRegistration> = {}): EventRegistration {
  return {
    id: 'tk-1',
    ticketId: 'tk-1',
    eventId: GAMES_ID,
    employeeId: 'ML-2022-084',
    status: 'REGISTERED',
    registeredAt: '2026-09-20T08:00:00+07:00',
    updatedAt: '2026-09-20T08:00:00+07:00',
    attendeeName: 'Nguyễn Minh Anh',
    employeeCode: 'ML-2022-084',
    department: 'Ban Chuyển đổi số & Truyền thông nội bộ',
    acceptedRules: true,
    qrPayload: buildQrPayload('tk-1'),
    ...overrides,
  }
}

describe('MyTickets — danh sách vé', () => {
  it('15. chỉ hiển thị vé của employee hiện tại', async () => {
    saveRegistrations([
      // Vé hợp lệ của current employee
      makeRecord({ id: 'tk-mine', ticketId: 'tk-mine', eventId: 'ngay-hoi-hien-mau-2026' }),
      // Record của employee khác — không được hiển thị
      makeRecord({
        id: 'tk-other',
        ticketId: 'tk-other',
        employeeId: 'ML-9999-001',
        eventId: 'thien-nguyen-cong-dong-tra-vinh-2026',
      }),
    ])

    renderWithProviders(<AppRoutes />, { route: '/my-tickets', authed: true })
    await screen.findByRole('heading', { level: 1, name: 'Vé của tôi' }, { timeout: 4000 })

    // Vé của tôi hiện trong tab "Sắp diễn ra"
    const upcomingTab = await screen.findByRole('tab', { name: /^Sắp diễn ra/ }, { timeout: 4000 })
    await userEvent.click(upcomingTab)
    const panel = await screen.findByRole('tabpanel')
    expect(within(panel).getByRole('link', { name: /hiến máu/ })).toBeInTheDocument()

    // Vé của employee khác không xuất hiện ở bất kỳ đâu
    expect(
      screen.queryByRole('link', { name: /Thiện nguyện cộng đồng Trà Vinh/ }),
    ).not.toBeInTheDocument()
  })

  it('empty state từng nhóm có hành động gợi ý', async () => {
    renderWithProviders(<AppRoutes />, { route: '/my-tickets', authed: true })
    await screen.findByRole('heading', { level: 1, name: 'Vé của tôi' }, { timeout: 4000 })

    // Tab mặc định "Sắp diễn ra": có vé seed → ít nhất 1 thẻ
    await screen.findByRole('tab', { name: /^Sắp diễn ra/ })

    // Tab "Đã hủy" — chưa có vé nào → empty state + action
    await userEvent.click(await screen.findByRole('tab', { name: /^Đã hủy/ }, { timeout: 4000 }))
    const panel = await screen.findByRole('tabpanel')
    expect(within(panel).getByRole('heading', { name: 'Không có vé đã hủy' })).toBeInTheDocument()
    expect(within(panel).getByRole('link', { name: 'Khám phá sự kiện' })).toHaveAttribute(
      'href',
      '/events',
    )
  })

  it('23. không có interactive element lồng nhau trên My Tickets', async () => {
    saveRegistrations([makeRecord()])
    const { container } = renderWithProviders(<AppRoutes />, {
      route: '/my-tickets',
      authed: true,
    })
    await screen.findByRole('heading', { level: 1, name: 'Vé của tôi' }, { timeout: 4000 })

    expect(container.querySelector('a button')).toBeNull()
    expect(container.querySelector('a a')).toBeNull()
    expect(container.querySelector('button a')).toBeNull()
    expect(container.querySelector('button button')).toBeNull()
  })
})

describe('TicketDetail — QR & thông tin', () => {
  it('16+21. direct reload ticket URL render đúng thông tin vé', async () => {
    saveRegistrations([makeRecord()])

    // Route trực tiếp (như reload trình duyệt)
    renderWithProviders(<AppRoutes />, { route: '/my-tickets/tk-1', authed: true })

    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: /Hội thao Mỹ Lan Games 2026/ },
        { timeout: 4000 },
      ),
    ).toBeInTheDocument()
    // Thông tin người tham dự (header cũng hiển thị tên user → getAllByText)
    expect(screen.getAllByText('Nguyễn Minh Anh').length).toBeGreaterThan(0)
    expect(screen.getAllByText('ML-2022-084').length).toBeGreaterThan(0)
    expect(screen.getAllByText(/Ban Chuyển đổi số & Truyền thông nội bộ/).length).toBeGreaterThan(0)
    // Mã QR thật có accessible description
    expect(screen.getByRole('img', { name: /Mã QR check-in cho vé TK-1/ })).toBeInTheDocument()
    // Hướng dẫn check-in
    expect(screen.getByText(/Đưa mã này cho nhân viên check-in/)).toBeInTheDocument()
    // CTA về event detail
    expect(screen.getByRole('link', { name: /Xem chi tiết sự kiện/ })).toHaveAttribute(
      'href',
      `/events/${GAMES_ID}`,
    )
  })

  it('17. QR payload chỉ chứa ticketId — không email hay dữ liệu cá nhân', () => {
    const payload = buildQrPayload('tk-1')
    expect(payload).toBe('mylan-connect://ticket/tk-1')
    expect(payload).not.toContain('@')
    expect(payload).not.toContain('mylan.vn')
    expect(payload).not.toContain('ML-2022-084')
    expect(payload).not.toContain('Ban Chuyển')
  })

  it('14. vé WAITLISTED không có QR hoạt động', async () => {
    saveRegistrations([
      makeRecord({
        id: 'tk-wait',
        ticketId: 'tk-wait',
        status: 'WAITLISTED',
        queuePosition: 9,
        qrPayload: undefined,
      }),
    ])

    renderWithProviders(<AppRoutes />, { route: '/my-tickets/tk-wait', authed: true })
    await screen.findByRole(
      'heading',
      { level: 1, name: /Hội thao Mỹ Lan Games 2026/ },
      { timeout: 4000 },
    )

    // Không có QR check-in — có placeholder "vé chờ chưa kích hoạt"
    expect(screen.queryByRole('img', { name: /Mã QR check-in/ })).not.toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Vé chưa kích hoạt/ })).toBeInTheDocument()
    expect(screen.getByText(/Vị trí hàng chờ: #9/)).toBeInTheDocument()
    // Trạng thái hiển thị bằng text (badge card + InfoField)
    expect(screen.getAllByText('Đang trong danh sách chờ').length).toBeGreaterThan(0)
  })

  it('22. ticket ID không tồn tại → trạng thái not-found riêng', async () => {
    renderWithProviders(<AppRoutes />, { route: '/my-tickets/khong-ton-tai', authed: true })

    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: 'Không tìm thấy vé' },
        { timeout: 4000 },
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('link', { name: 'Quay lại Vé của tôi' })).toHaveAttribute(
      'href',
      '/my-tickets',
    )
  })

  it('23. không có interactive element lồng nhau trên Ticket Detail', async () => {
    saveRegistrations([makeRecord()])
    const { container } = renderWithProviders(<AppRoutes />, {
      route: '/my-tickets/tk-1',
      authed: true,
    })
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

describe('TicketDetail — sync với registration service', () => {
  it('registration tạo qua service hiện ngay trên direct ticket route', async () => {
    // Tạo record không qua UI (như "reload sau khi đăng ký ở phiên trước")
    await getRegistrationService().register({
      eventId: GAMES_ID,
      employeeId: 'ML-2022-084',
      attendeeName: 'Nguyễn Minh Anh',
      employeeCode: 'ML-2022-084',
      department: 'Ban Chuyển đổi số & Truyền thông nội bộ',
      acceptedRules: true,
    })
    const created = loadRegistrations().find((record) => record.eventId === GAMES_ID)
    expect(created).toBeDefined()

    renderWithProviders(<AppRoutes />, {
      route: `/my-tickets/${created?.ticketId ?? ''}`,
      authed: true,
    })

    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: /Hội thao Mỹ Lan Games 2026/ },
        { timeout: 4000 },
      ),
    ).toBeInTheDocument()
    expect(screen.getByRole('img', { name: /Mã QR check-in/ })).toBeInTheDocument()
  })
})
