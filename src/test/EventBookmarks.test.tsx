import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'

import { AppRoutes } from '@/app/router'
import { clearSession } from '@/features/auth/auth-storage'
import { resetEventService } from '@/features/events/event-service'
import { renderWithProviders } from '@/test/utils'

const GAMES_ID = 'hoi-thao-my-lan-games-2026'
const BADMINTON_ID = 'giai-cau-long-my-lan-open-2026'

function renderDetail(id = GAMES_ID) {
  return renderWithProviders(<AppRoutes />, { route: `/events/${id}`, authed: true })
}

async function waitForDetail(titlePattern: RegExp) {
  return screen.findByRole('heading', { level: 1, name: titlePattern }, { timeout: 4000 })
}

afterEach(() => {
  resetEventService()
  clearSession()
})

describe('EventBookmarks — trạng thái theo event.id', () => {
  it('lưu event A → sang related event B: B không bị kế thừa saved → quay lại A vẫn saved', async () => {
    renderDetail(GAMES_ID)
    await waitForDetail(/Hội thao Mỹ Lan Games 2026/)

    // 1. Lưu event A
    const saveA = screen.getByRole('button', { name: 'Lưu sự kiện' })
    expect(saveA).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(saveA)
    expect(saveA).toHaveAttribute('aria-pressed', 'true')

    // 2. Điều hướng sang related event B (không remount component — chỉ đổi :eventId)
    const linkB = screen.getAllByRole('link', {
      name: /Giải cầu lông Mỹ Lan Open 2026/,
    })[0]
    await userEvent.click(linkB)
    await waitForDetail(/Giải cầu lông Mỹ Lan Open 2026/)

    // 3. B không được tự động saved (B isSaved=false trong mock data)
    const saveB = screen.getByRole('button', { name: 'Lưu sự kiện' })
    expect(saveB).toHaveAttribute('aria-pressed', 'false')
    expect(BADMINTON_ID).toBeTruthy()

    // 4. Quay lại A qua related events của B → A vẫn saved
    const linkA = screen.getAllByRole('link', { name: /Hội thao Mỹ Lan Games 2026/ })[0]
    await userEvent.click(linkA)
    await waitForDetail(/Hội thao Mỹ Lan Games 2026/)

    const saveAgain = screen.getByRole('button', { name: 'Lưu sự kiện' })
    expect(saveAgain).toHaveAttribute('aria-pressed', 'true')
  })

  it('bookmark từ FeaturedEventCard được phản ánh trong detail', async () => {
    renderWithProviders(<AppRoutes />, { route: '/events', authed: true })
    await screen.findByText(/Hiển thị 10 kết quả/, {}, { timeout: 4000 })

    // Featured = Hội thao Mỹ Lan Games — chờ card load (query featured xong sau list)
    const featuredSave = await screen.findByRole(
      'button',
      { name: 'Lưu sự kiện nổi bật' },
      { timeout: 4000 },
    )
    expect(featuredSave).toHaveAttribute('aria-pressed', 'false')
    await userEvent.click(featuredSave)
    expect(featuredSave).toHaveAttribute('aria-pressed', 'true')

    // Vào detail cùng event → trạng thái phải đọc từ nguồn chung
    await userEvent.click(screen.getByRole('link', { name: 'Xem chi tiết sự kiện' }))
    await waitForDetail(/Hội thao Mỹ Lan Games 2026/)

    const detailSave = screen.getByRole('button', { name: 'Lưu sự kiện' })
    expect(detailSave).toHaveAttribute('aria-pressed', 'true')
  })

  it('toggle tại detail được phản ánh khi quay lại discovery', async () => {
    renderDetail(GAMES_ID)
    await waitForDetail(/Hội thao Mỹ Lan Games 2026/)

    // Lưu tại detail (event này cũng chính là featured)
    const detailSave = screen.getByRole('button', { name: 'Lưu sự kiện' })
    await userEvent.click(detailSave)
    expect(detailSave).toHaveAttribute('aria-pressed', 'true')

    // Quay về discovery qua breadcrumb (scope để không trúng sidebar "Sự kiện")
    const breadcrumb = screen.getByRole('navigation', { name: 'Đường dẫn trang' })
    await userEvent.click(within(breadcrumb).getByRole('link', { name: 'Sự kiện' }))
    await screen.findByText(/Hiển thị 10 kết quả/, {}, { timeout: 4000 })

    // Featured card phải thấy trạng thái đã lưu
    await waitFor(
      () => {
        expect(screen.getByRole('button', { name: 'Lưu sự kiện nổi bật' })).toHaveAttribute(
          'aria-pressed',
          'true',
        )
      },
      { timeout: 4000 },
    )
  })
})
