import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useNavigate } from 'react-router-dom'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AppRoutes } from '@/app/router'
import { clearSession } from '@/features/auth/auth-storage'
import { resetEventService } from '@/features/events/event-service'
import { renderWithProviders } from '@/test/utils'

/**
 * jsdom không có scrollIntoView — polyfill bằng spy để assert.
 * instances[i] chứa `this` của mỗi lần gọi → xác nhận đúng element được scroll.
 */
let scrollSpy: ReturnType<typeof vi.fn>

beforeEach(() => {
  scrollSpy = vi.fn()
  Element.prototype.scrollIntoView = scrollSpy as unknown as Element['scrollIntoView']
})

afterEach(() => {
  vi.restoreAllMocks()
  resetEventService()
  clearSession()
})

async function waitForDetail(titlePattern: RegExp) {
  return screen.findByRole('heading', { level: 1, name: titlePattern }, { timeout: 4000 })
}

/** Nút điều hướng test — gửi sang event khác cùng hash #sec-agenda. */
function NavProbe({ to, label }: { to: string; label: string }) {
  const navigate = useNavigate()
  return (
    <button
      type="button"
      onClick={() => {
        void navigate(to)
      }}
    >
      {label}
    </button>
  )
}

describe('EventDetail — hash scroll sau async load', () => {
  it('điều hướng từ discovery bằng "Xem lịch trình" → scroll tới #sec-agenda sau khi query xong', async () => {
    renderWithProviders(<AppRoutes />, { route: '/events', authed: true })
    await screen.findByText(/Hiển thị 10 kết quả/, {}, { timeout: 4000 })

    // Featured query xong sau list — chờ card thật sự xuất hiện
    const agendaLink = await screen.findByRole(
      'link',
      { name: 'Xem lịch trình' },
      { timeout: 4000 },
    )
    await userEvent.click(agendaLink)
    await waitForDetail(/Hội thao Mỹ Lan Games 2026/)

    // Query đã isSuccess → effect scroll chạy cho hash #sec-agenda
    expect(scrollSpy).toHaveBeenCalled()
    const target = document.getElementById('sec-agenda')
    expect(target).not.toBeNull()
    expect(scrollSpy.mock.instances).toContain(target)
    // Method call: `this` vào mock.instances, args chỉ chứa [options]
    const firstCall = scrollSpy.mock.calls[0] as [ScrollIntoViewOptions] | undefined
    expect(firstCall?.[0]?.behavior).toMatch(/^(auto|smooth)$/)
  })

  it('direct route có hash /events/:id#sec-rules hoạt động sau reload', async () => {
    renderWithProviders(<AppRoutes />, {
      route: '/events/giai-cau-long-my-lan-open-2026#sec-rules',
      authed: true,
    })
    await waitForDetail(/Giải cầu lông Mỹ Lan Open 2026/)

    expect(scrollSpy).toHaveBeenCalled()
    expect(scrollSpy.mock.instances).toContain(document.getElementById('sec-rules'))
  })

  it('hash không tồn tại không throw và không scroll', async () => {
    expect(() =>
      renderWithProviders(<AppRoutes />, {
        route: `/events/hoi-thao-my-lan-games-2026#khong-ton-tai`,
        authed: true,
      }),
    ).not.toThrow()

    await waitForDetail(/Hội thao Mỹ Lan Games 2026/)
    // Đợi qua một nhịp effect — scroll không được gọi cho hash lạ
    await new Promise((resolve) => setTimeout(resolve, 50))
    expect(scrollSpy).not.toHaveBeenCalled()
  })

  it('A#sec-agenda → B#sec-agenda (cùng hash, cả hai query đã cache) vẫn scroll section của event mới', async () => {
    renderWithProviders(
      <>
        <AppRoutes />
        <NavProbe to="/events/giai-cau-long-my-lan-open-2026#sec-agenda" label="Sang B" />
        <NavProbe to="/events/hoi-thao-my-lan-games-2026#sec-agenda" label="Quay A" />
      </>,
      { route: '/events/hoi-thao-my-lan-games-2026#sec-agenda', authed: true },
    )

    // A load xong — scroll section của A
    await waitForDetail(/Hội thao Mỹ Lan Games 2026/)
    expect(scrollSpy).toHaveBeenCalled()
    const sectionOfA = document.getElementById('sec-agenda')
    expect(sectionOfA).not.toBeNull()

    // Quay sang B cùng hash — query B fetch xong rồi scroll section của B
    await userEvent.click(screen.getByRole('button', { name: 'Sang B' }))
    await waitForDetail(/Giải cầu lông Mỹ Lan Open 2026/)
    const sectionOfB = document.getElementById('sec-agenda')
    expect(sectionOfB).not.toBeNull()
    expect(sectionOfB).not.toBe(sectionOfA)
    scrollSpy.mockClear()

    // Quay về A — cả hai query đã cache (isSuccess true ngay),
    // hash giống hệt → chỉ eventId trong deps là đổi → effect vẫn phải chạy.
    await userEvent.click(screen.getByRole('button', { name: 'Quay A' }))
    await waitForDetail(/Hội thao Mỹ Lan Games 2026/)

    const sectionNowA = document.getElementById('sec-agenda')
    expect(sectionNowA).not.toBeNull()
    expect(scrollSpy).toHaveBeenCalled()
    // Đúng section của event hiện tại (A), không phải element cũ còn sót
    expect(scrollSpy.mock.instances).toContain(sectionNowA)
    expect(scrollSpy.mock.instances.at(-1)).toBe(sectionNowA)
  })

  it('bấm mục lục trên detail gọi scroll đúng section', async () => {
    renderWithProviders(<AppRoutes />, {
      route: '/events/hoi-thao-my-lan-games-2026',
      authed: true,
    })
    await waitForDetail(/Hội thao Mỹ Lan Games 2026/)

    const toc = screen.getByRole('navigation', { name: 'Mục lục sự kiện' })
    const link = screen.getByRole('link', { name: 'Điều kiện & Quyền lợi' })
    expect(toc).toContainElement(link)

    await userEvent.click(link)

    expect(scrollSpy).toHaveBeenCalled()
    expect(scrollSpy.mock.instances).toContain(document.getElementById('sec-rules'))
  })
})
