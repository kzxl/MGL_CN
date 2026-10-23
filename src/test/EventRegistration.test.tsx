import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AppRoutes } from '@/app/router'
import { clearSession } from '@/features/auth/auth-storage'
import { resetEventService } from '@/features/events/event-service'
import { setMockEventServiceError } from '@/features/events/mock-event-service'
import {
  buildQrPayload,
  clearRegistrations,
  getRegistrationService,
  loadRegistrations,
  REGISTRATION_STORAGE_KEY,
  resetRegistrationService,
  saveRegistrations,
  setMockRegistrationServiceError,
} from '@/features/events/registration'
import type { EventRegistration } from '@/features/events/registration'
import { renderWithProviders } from '@/test/utils'

const GAMES_ID = 'hoi-thao-my-lan-games-2026'
const WORKSHOP_ID = 'workshop-generative-ai-2026'
const GREEN_DAY_ID = 'my-lan-green-day-2026'

afterEach(() => {
  resetEventService()
  resetRegistrationService()
  setMockRegistrationServiceError(false)
  setMockEventServiceError(false)
  clearRegistrations()
  clearSession()
  vi.restoreAllMocks()
})

function renderDetail(id: string) {
  return renderWithProviders(<AppRoutes />, { route: `/events/${id}`, authed: true })
}

async function waitForDetail(titlePattern: RegExp) {
  return screen.findByRole('heading', { level: 1, name: titlePattern }, { timeout: 4000 })
}

/** Mở registration sheet từ CTA trên Event Detail. */
async function openSheet(
  eventId: string,
  ctaName: 'Đăng ký tham gia' | 'Đăng ký danh sách chờ',
  titlePattern: RegExp,
) {
  renderDetail(eventId)
  await waitForDetail(titlePattern)
  const ctas = screen.getAllByRole('button', { name: ctaName })
  await userEvent.click(ctas[0])
  const dialogName =
    ctaName === 'Đăng ký tham gia' ? 'Xác nhận đăng ký tham dự' : 'Tham gia danh sách chờ'
  return screen.findByRole('dialog', { name: dialogName }, { timeout: 4000 })
}

function makeRecord(overrides: Partial<EventRegistration> = {}): EventRegistration {
  return {
    id: 'reg-test-1',
    ticketId: 'reg-test-1',
    eventId: GAMES_ID,
    employeeId: 'ML-2022-084',
    status: 'REGISTERED',
    registeredAt: '2026-09-20T08:00:00+07:00',
    updatedAt: '2026-09-20T08:00:00+07:00',
    attendeeName: 'Nguyễn Minh Anh',
    employeeCode: 'ML-2022-084',
    department: 'Ban Chuyển đổi số & Truyền thông nội bộ',
    acceptedRules: true,
    qrPayload: buildQrPayload('reg-test-1'),
    ...overrides,
  }
}

describe('EventRegistration — mở sheet & validation', () => {
  it('1. mở registration sheet từ detail với thông tin đọc từ AuthContext', async () => {
    const dialog = await openSheet(GAMES_ID, 'Đăng ký tham gia', /Hội thao Mỹ Lan Games 2026/)

    // Thông tin nhân viên read-only
    expect(within(dialog).getByLabelText('Họ và tên')).toHaveValue('Nguyễn Minh Anh')
    expect(within(dialog).getByLabelText('Mã nhân viên')).toHaveValue('ML-2022-084')
    expect(within(dialog).getByLabelText('Đơn vị công tác')).toHaveValue(
      'Ban Chuyển đổi số & Truyền thông nội bộ',
    )
    // Tóm tắt sự kiện trong sheet
    expect(within(dialog).getByText(/Hội thao Mỹ Lan Games 2026/)).toBeInTheDocument()
  })

  it('2. desktop dùng dialog semantics: aria-labelledby, focus trap, Escape đóng', async () => {
    const dialog = await openSheet(GAMES_ID, 'Đăng ký tham gia', /Hội thao Mỹ Lan Games 2026/)

    // Radix Dialog semantics: role dialog (implicit) + aria-labelledby trỏ tới Title
    expect(dialog).toHaveAttribute('aria-labelledby')
    // Focus được chuyển vào dialog (focus trap)
    await waitFor(() => expect(dialog.contains(document.activeElement)).toBe(true))

    // Escape đóng sheet (Radix Dialog)
    await userEvent.keyboard('{Escape}')
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })

  it('3. validation checkbox bắt buộc — lỗi bằng text + focus error summary', async () => {
    const dialog = await openSheet(GAMES_ID, 'Đăng ký tham gia', /Hội thao Mỹ Lan Games 2026/)

    // Submit ngay khi chưa tick checkbox nào
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận đăng ký tham dự' }))

    // Error summary role="alert", focus chuyển tới
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Không thể tiếp tục')
    // Nội dung lỗi: “Bạn cần xác nhận thông tin người tham dự là chính xác.”
    expect(alert).toHaveTextContent(/xác nhận thông tin người tham dự là chính xác/i)
    expect(alert).toHaveTextContent(/đồng ý nội quy sự kiện/i)
    expect(document.activeElement).toHaveAttribute('role', 'alert')

    // Chưa tạo registration nào
    expect(loadRegistrations()).toHaveLength(0)
  })

  it('24. sheet dùng ResponsiveSheet — có nút Đóng riêng của sheet primitive', async () => {
    const dialog = await openSheet(GAMES_ID, 'Đăng ký tham gia', /Hội thao Mỹ Lan Games 2026/)
    // ResponsiveSheet: aria-label "Đóng" (Dialog primitive dùng "Đóng hộp thoại")
    expect(within(dialog).getByRole('button', { name: 'Đóng' })).toBeInTheDocument()
  })
})

describe('EventRegistration — luồng REGISTERED', () => {
  it('4. submit success tạo đúng một registration đầy đủ', async () => {
    const dialog = await openSheet(GAMES_ID, 'Đăng ký tham gia', /Hội thao Mỹ Lan Games 2026/)

    await userEvent.click(within(dialog).getByLabelText(/Xác nhận thông tin người tham dự/))
    await userEvent.click(within(dialog).getByLabelText(/Đồng ý nội quy sự kiện/))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận đăng ký tham dự' }))

    // Success view theo thiết kế "Đăng ký thành công và vé desktop"
    expect(
      await screen.findByText('Bạn đã đăng ký thành công!', {}, { timeout: 4000 }),
    ).toBeInTheDocument()
    expect(screen.getByText('Đăng ký sự kiện thành công!')).toBeInTheDocument() // toast

    const records = loadRegistrations().filter((record) => record.eventId === GAMES_ID)
    expect(records).toHaveLength(1)
    expect(records[0].status).toBe('REGISTERED')
    expect(records[0].attendeeName).toBe('Nguyễn Minh Anh')
    expect(records[0].employeeCode).toBe('ML-2022-084')
    expect(records[0].acceptedRules).toBe(true)
    expect(records[0].qrPayload).toBe(buildQrPayload(records[0].id))
  })

  it('5. double-click submit không tạo duplicate record', async () => {
    const dialog = await openSheet(GAMES_ID, 'Đăng ký tham gia', /Hội thao Mỹ Lan Games 2026/)

    await userEvent.click(within(dialog).getByLabelText(/Xác nhận thông tin người tham dự/))
    await userEvent.click(within(dialog).getByLabelText(/Đồng ý nội quy sự kiện/))

    const submit = within(dialog).getByRole('button', { name: 'Xác nhận đăng ký tham dự' })
    await userEvent.click(submit)
    // Click lần nữa trong lúc mutation đang chạy — bị ref guard chặn
    if (!submit.hasAttribute('disabled')) {
      await userEvent.click(submit)
    }

    expect(
      await screen.findByText('Bạn đã đăng ký thành công!', {}, { timeout: 4000 }),
    ).toBeInTheDocument()
    const records = loadRegistrations().filter((record) => record.eventId === GAMES_ID)
    expect(records).toHaveLength(1)
  })

  it('6. lỗi service giữ nguyên form và retry được', async () => {
    const dialog = await openSheet(GAMES_ID, 'Đăng ký tham gia', /Hội thao Mỹ Lan Games 2026/)

    await userEvent.click(within(dialog).getByLabelText(/Xác nhận thông tin người tham dự/))
    await userEvent.click(within(dialog).getByLabelText(/Đồng ý nội quy sự kiện/))

    setMockRegistrationServiceError(true)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận đăng ký tham dự' }))

    // Lỗi service hiện alert — form & dialog vẫn còn
    const errorAlert = await screen.findByText(
      'Không thể xử lý đăng ký lúc này.',
      {},
      { timeout: 4000 },
    )
    expect(errorAlert).toBeInTheDocument()
    expect(screen.getByRole('dialog', { name: 'Xác nhận đăng ký tham dự' })).toBeInTheDocument()
    expect(within(dialog).getByLabelText(/Xác nhận thông tin người tham dự/)).toBeChecked()
    expect(loadRegistrations()).toHaveLength(0)

    // Sửa nguồn lỗi rồi retry → thành công
    setMockRegistrationServiceError(false)
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận đăng ký tham dự' }))
    expect(
      await screen.findByText('Bạn đã đăng ký thành công!', {}, { timeout: 4000 }),
    ).toBeInTheDocument()
    expect(loadRegistrations().filter((record) => record.eventId === GAMES_ID)).toHaveLength(1)
  })

  it('7. reload vẫn đọc lại registration từ storage (query mới)', async () => {
    const first = renderDetail(GAMES_ID)
    await waitForDetail(/Hội thao Mỹ Lan Games 2026/)
    await userEvent.click(screen.getAllByRole('button', { name: 'Đăng ký tham gia' })[0])
    const dialog = await screen.findByRole(
      'dialog',
      { name: 'Xác nhận đăng ký tham dự' },
      { timeout: 4000 },
    )
    await userEvent.click(within(dialog).getByLabelText(/Xác nhận thông tin người tham dự/))
    await userEvent.click(within(dialog).getByLabelText(/Đồng ý nội quy sự kiện/))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận đăng ký tham dự' }))
    await screen.findByText('Bạn đã đăng ký thành công!', {}, { timeout: 4000 })

    // "Reload": unmount toàn bộ rồi mount lại từ đầu — state đọc lại từ localStorage
    first.unmount()
    expect(loadRegistrations().filter((r) => r.eventId === GAMES_ID)).toHaveLength(1)

    renderDetail(GAMES_ID)
    await waitForDetail(/Hội thao Mỹ Lan Games 2026/)
    // CTA đã đổi thành link "Xem vé của tôi" (aside desktop + mobile sticky cùng render)
    const links = await screen.findAllByRole('link', { name: /Xem vé của tôi/ }, { timeout: 4000 })
    expect(links.length).toBeGreaterThan(0)
    expect(links[0]).toHaveAttribute('href', '/my-tickets')
    expect(screen.queryAllByRole('button', { name: 'Đăng ký tham gia' })).toHaveLength(0)
    expect(screen.queryByRole('dialog')).not.toBeInTheDocument()
  })

  it('10. sau thành công, đóng success → detail đổi CTA "Xem vé của tôi"', async () => {
    const dialog = await openSheet(GAMES_ID, 'Đăng ký tham gia', /Hội thao Mỹ Lan Games 2026/)
    await userEvent.click(within(dialog).getByLabelText(/Xác nhận thông tin người tham dự/))
    await userEvent.click(within(dialog).getByLabelText(/Đồng ý nội quy sự kiện/))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận đăng ký tham dự' }))
    await screen.findByText('Bạn đã đăng ký thành công!', {}, { timeout: 4000 })

    // Về danh sách sự kiện → đóng sheet, detail refetch do invalidate
    await userEvent.click(screen.getByRole('button', { name: 'Về danh sách sự kiện' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    // Aside desktop + mobile sticky cùng render CTA trong jsdom → findAll
    const links = await screen.findAllByRole('link', { name: /Xem vé của tôi/ }, { timeout: 4000 })
    expect(links.length).toBeGreaterThan(0)
    expect(links[0]).toHaveAttribute('href', '/my-tickets')
  })

  it('11. event card trên discovery hiện badge "Đã đăng ký" sau đăng ký', async () => {
    // Đăng ký Workshop (không phải featured)
    const first = renderDetail(WORKSHOP_ID)
    await waitForDetail(/Generative AI/)
    await userEvent.click(screen.getAllByRole('button', { name: 'Đăng ký tham gia' })[0])
    const dialog = await screen.findByRole(
      'dialog',
      { name: 'Xác nhận đăng ký tham dự' },
      { timeout: 4000 },
    )
    await userEvent.click(within(dialog).getByLabelText(/Xác nhận thông tin người tham dự/))
    await userEvent.click(within(dialog).getByLabelText(/Đồng ý nội quy sự kiện/))
    await userEvent.click(within(dialog).getByRole('button', { name: 'Xác nhận đăng ký tham dự' }))
    await screen.findByText('Bạn đã đăng ký thành công!', {}, { timeout: 4000 })
    first.unmount()

    // Mount lại discovery — card Workshop phải có badge "Đã đăng ký"
    // (desktop grid + mobile compact list cùng render trong jsdom → findAll)
    renderWithProviders(<AppRoutes />, { route: '/events', authed: true })
    await screen.findByText('Hiển thị 10 kết quả', {}, { timeout: 4000 })
    const headings = await screen.findAllByRole(
      'heading',
      { level: 3, name: /Generative AI/ },
      { timeout: 4000 },
    )
    expect(headings.length).toBeGreaterThan(0)
    const card = headings[0].closest('article')
    expect(card).not.toBeNull()
    expect(within(card as HTMLElement).getByText('Đã đăng ký')).toBeInTheDocument()
  })
})

describe('EventRegistration — luồng WAITLISTED', () => {
  it('12+13. sự kiện đầy chỗ → WAITLISTED với queuePosition = waitlistCount + 1', async () => {
    // Green Day: waitlistCount seed = 8, FULL_WAITLIST
    const dialog = await openSheet(GREEN_DAY_ID, 'Đăng ký danh sách chờ', /Green Day/)

    // Sheet giải thích sự kiện đã đủ chỗ
    expect(within(dialog).getByText('Sự kiện đã đủ chỗ')).toBeInTheDocument()
    expect(within(dialog).getByText(/8 người trong danh sách chờ/)).toBeInTheDocument()

    await userEvent.click(within(dialog).getByLabelText(/Xác nhận thông tin người tham dự/))
    await userEvent.click(within(dialog).getByLabelText(/Đồng ý nội quy sự kiện/))
    await userEvent.click(
      within(dialog).getByRole('button', { name: 'Xác nhận vào danh sách chờ #9' }),
    )

    // Success view danh sách chờ
    expect(
      await screen.findByText('Đã tham gia danh sách chờ!', {}, { timeout: 4000 }),
    ).toBeInTheDocument()
    expect(screen.getByText(/Vị trí hiện tại: #9/)).toBeInTheDocument()

    const records = loadRegistrations().filter((record) => record.eventId === GREEN_DAY_ID)
    expect(records).toHaveLength(1)
    expect(records[0].status).toBe('WAITLISTED')
    expect(records[0].queuePosition).toBe(9)
    // Vé chờ không có QR payload
    expect(records[0].qrPayload).toBeUndefined()
  })
})

describe('EventRegistration — storage an toàn', () => {
  it('8. JSON hỏng trong storage không crash, trả về rỗng', () => {
    localStorage.setItem(REGISTRATION_STORAGE_KEY, '{hong-json!!!')
    expect(() => loadRegistrations()).not.toThrow()
    expect(loadRegistrations()).toEqual([])
  })

  it('9. record sai schema bị loại bỏ, record hợp lệ được giữ', () => {
    const valid = makeRecord()
    localStorage.setItem(
      REGISTRATION_STORAGE_KEY,
      JSON.stringify([{ id: 123 }, 'junk-string', { ...valid, status: 'LA_MA' }, valid]),
    )

    const loaded = loadRegistrations()
    expect(loaded).toHaveLength(1)
    expect(loaded[0].id).toBe(valid.id)
  })

  it('5b. service idempotent — gọi register 2 lần cho cùng event chỉ tạo 1 record', async () => {
    const service = getRegistrationService()
    const input = {
      eventId: GAMES_ID,
      employeeId: 'ML-2022-084',
      attendeeName: 'Nguyễn Minh Anh',
      employeeCode: 'ML-2022-084',
      department: 'Ban Chuyển đổi số & Truyền thông nội bộ',
      acceptedRules: true,
    }
    const first = await service.register(input)
    const second = await service.register(input)

    expect(second.id).toBe(first.id)
    expect(loadRegistrations().filter((record) => record.eventId === GAMES_ID)).toHaveLength(1)
  })
})

describe('EventRegistration — hủy đăng ký', () => {
  it('18. hủy cần dialog xác nhận — "Giữ lại vé" không đổi trạng thái', async () => {
    saveRegistrations([makeRecord()])
    renderWithProviders(<AppRoutes />, { route: '/my-tickets/reg-test-1', authed: true })

    await waitForDetail(/Hội thao Mỹ Lan Games 2026/)
    await userEvent.click(screen.getByRole('button', { name: 'Hủy đăng ký' }))

    // Dialog xác nhận (Radix Dialog — Escape được hỗ trợ)
    const confirmDialog = await screen.findByRole(
      'dialog',
      { name: 'Hủy đăng ký sự kiện?' },
      { timeout: 4000 },
    )
    await userEvent.click(within(confirmDialog).getByRole('button', { name: 'Giữ lại vé' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())

    // Trạng thái giữ nguyên
    expect(loadRegistrations()[0].status).toBe('REGISTERED')
  })

  it('19. hủy thành công → ticket CANCELLED, QR vô hiệu, detail trở lại CTA đăng ký', async () => {
    saveRegistrations([makeRecord()])
    renderWithProviders(<AppRoutes />, { route: '/my-tickets/reg-test-1', authed: true })

    await waitForDetail(/Hội thao Mỹ Lan Games 2026/)
    await userEvent.click(screen.getByRole('button', { name: 'Hủy đăng ký' }))
    const confirmDialog = await screen.findByRole(
      'dialog',
      { name: 'Hủy đăng ký sự kiện?' },
      { timeout: 4000 },
    )
    await userEvent.click(within(confirmDialog).getByRole('button', { name: 'Xác nhận hủy' }))

    // Toast + trạng thái vé
    expect(await screen.findByText(/Đã hủy đăng ký/, {}, { timeout: 4000 })).toBeInTheDocument()
    expect(loadRegistrations()[0].status).toBe('CANCELLED')
    expect(loadRegistrations()[0].qrPayload).toBeUndefined()
    // Badge + QR vô hiệu trên ticket (navy header + InfoField cùng hiển thị "Đã hủy")
    const cancelledTexts = await screen.findAllByText('Đã hủy', {}, { timeout: 4000 })
    expect(cancelledTexts.length).toBeGreaterThan(0)
    expect(screen.getByRole('img', { name: /Vé đã hủy/ })).toBeInTheDocument()

    // Detail sự kiện trở lại CTA Đăng ký (mount mới như một phiên duyệt mới)
    renderDetail(GAMES_ID)
    const detailHeadings = await screen.findAllByRole(
      'heading',
      { level: 1, name: /Hội thao Mỹ Lan Games 2026/ },
      { timeout: 4000 },
    )
    expect(detailHeadings.length).toBeGreaterThan(0)
    // Overlay: record CANCELLED + seed NOT_REGISTERED → CTA đăng ký trở lại
    await waitFor(
      () => {
        expect(screen.getAllByRole('button', { name: 'Đăng ký tham gia' }).length).toBeGreaterThan(
          0,
        )
      },
      { timeout: 4000 },
    )
  })

  it('20. vé đã check-in không được hủy', async () => {
    saveRegistrations([
      makeRecord({
        id: 'reg-checked',
        ticketId: 'reg-checked',
        checkedInAt: '2026-11-07T08:00:00+07:00',
      }),
    ])
    renderWithProviders(<AppRoutes />, { route: '/my-tickets/reg-checked', authed: true })

    await waitForDetail(/Hội thao Mỹ Lan Games 2026/)
    expect(screen.queryByRole('button', { name: 'Hủy đăng ký' })).not.toBeInTheDocument()
  })
})

describe('RegistrationService — bảo vệ quy tắc hủy ở tầng dữ liệu', () => {
  it('không cho hủy vé đã check-in và giữ nguyên storage', async () => {
    const checkedIn = makeRecord({
      id: 'reg-checked-service',
      ticketId: 'reg-checked-service',
      status: 'CHECKED_IN',
      checkedInAt: '2026-11-07T08:00:00+07:00',
    })
    saveRegistrations([checkedIn])

    await expect(
      getRegistrationService().cancel(checkedIn.id, checkedIn.employeeId),
    ).rejects.toThrow(/đã check-in|không còn hiệu lực/i)
    expect(loadRegistrations()).toEqual([checkedIn])
  })

  it('không cho hủy đăng ký của sự kiện đã kết thúc', async () => {
    const completed = makeRecord({
      id: 'reg-completed-service',
      ticketId: 'reg-completed-service',
      eventId: 'ca-phe-ket-noi-thang-9-2026',
    })
    saveRegistrations([completed])

    await expect(
      getRegistrationService().cancel(completed.id, completed.employeeId),
    ).rejects.toThrow(/đã bắt đầu hoặc kết thúc/i)
    expect(loadRegistrations()).toEqual([completed])
  })

  it('không cho nhân viên khác hủy đăng ký', async () => {
    const record = makeRecord({ id: 'reg-owner-service', ticketId: 'reg-owner-service' })
    saveRegistrations([record])

    await expect(getRegistrationService().cancel(record.id, 'ML-9999-001')).rejects.toThrow(
      /không tìm thấy đăng ký/i,
    )
    expect(loadRegistrations()).toEqual([record])
  })

  it('cho phép chủ vé hủy đăng ký của sự kiện sắp diễn ra', async () => {
    const record = makeRecord({ id: 'reg-valid-service', ticketId: 'reg-valid-service' })
    saveRegistrations([record])

    const cancelled = await getRegistrationService().cancel(record.id, record.employeeId)

    expect(cancelled.status).toBe('CANCELLED')
    expect(cancelled.qrPayload).toBeUndefined()
    expect(loadRegistrations()).toEqual([cancelled])
  })
})
