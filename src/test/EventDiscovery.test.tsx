import { screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useLocation } from 'react-router-dom'
import { afterEach, describe, expect, it } from 'vitest'

import { AppRoutes } from '@/app/router'
import { clearSession } from '@/features/auth/auth-storage'
import { resetEventService, setEventService } from '@/features/events/event-service'
import { applyEventFilters } from '@/features/events/event-filters'
import { MOCK_EVENTS } from '@/features/events/mock-events-data'
import { setMockEventServiceError } from '@/features/events/mock-event-service'
import { renderWithProviders } from '@/test/utils'

/** Probe lộ URL search params của MemoryRouter để test đồng bộ filter. */
function LocationProbe() {
  const location = useLocation()
  return <span data-testid="location-search">{location.search}</span>
}

function renderDiscovery(route = '/events') {
  return renderWithProviders(
    <>
      <AppRoutes />
      <LocationProbe />
    </>,
    { route, authed: true },
  )
}

function searchBox() {
  return screen.getByLabelText('Tìm kiếm sự kiện')
}

function cardHeadings(): string[] {
  return screen.getAllByRole('heading', { level: 3 }).map((heading) => heading.textContent ?? '')
}

afterEach(() => {
  setMockEventServiceError(false)
  resetEventService()
  clearSession()
})

describe('EventDiscovery — trạng thái tải', () => {
  it('render danh sách sự kiện thành công (featured + đủ kết quả)', async () => {
    renderDiscovery()

    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: /Khám phá sự kiện & hoạt động/ },
        { timeout: 4000 },
      ),
    ).toBeInTheDocument()
    expect(
      await screen.findByText('Hiển thị 10 kết quả', {}, { timeout: 4000 }),
    ).toBeInTheDocument()
    // Featured event (h2)
    expect(
      await screen.findByRole(
        'heading',
        { level: 2, name: /Hội thao Mỹ Lan Games 2026/ },
        { timeout: 4000 },
      ),
    ).toBeInTheDocument()
  })

  it('featured skeleton hiển thị trong lúc tải — không để vùng trống đột ngột', async () => {
    renderDiscovery()

    // Ngay sau render (featured query còn pending) đã có skeleton rõ ràng
    expect(screen.getByText('Đang tải sự kiện nổi bật…')).toBeInTheDocument()
    expect(screen.getAllByRole('region', { name: 'Sự kiện nổi bật' }).length).toBeGreaterThan(0)

    // Sau khi load xong skeleton biến mất, featured card thật xuất hiện
    expect(
      await screen.findByRole(
        'heading',
        { level: 2, name: /Hội thao Mỹ Lan Games 2026/ },
        { timeout: 4000 },
      ),
    ).toBeInTheDocument()
    expect(screen.queryByText('Đang tải sự kiện nổi bật…')).not.toBeInTheDocument()
  })

  it('featured query lỗi không chặn danh sách sự kiện', async () => {
    // Service giả: featured reject, list vẫn trả dữ liệu bình thường
    setEventService({
      getEvents: (filters) => Promise.resolve(applyEventFilters(MOCK_EVENTS, filters)),
      getFeaturedEvent: () => Promise.reject(new Error('featured service down')),
      getEventById: (eventId) =>
        Promise.resolve(MOCK_EVENTS.find((event) => event.id === eventId) ?? null),
    })
    renderDiscovery()

    // Danh sách vẫn dùng được
    expect(
      await screen.findByText('Hiển thị 10 kết quả', {}, { timeout: 4000 }),
    ).toBeInTheDocument()
    expect(screen.getAllByRole('heading', { level: 3 }).length).toBeGreaterThan(0)

    // Không có error state toàn trang, không còn skeleton treo, không featured card
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
    expect(screen.queryByText('Đang tải sự kiện nổi bật…')).not.toBeInTheDocument()
    expect(screen.queryByRole('link', { name: 'Xem chi tiết sự kiện' })).not.toBeInTheDocument()
  })

  it('hiển thị skeleton trong lúc tải, không màn hình trắng', () => {
    renderDiscovery()

    // Cả featured skeleton lẫn grid skeleton cùng role="status"
    expect(screen.getAllByRole('status').length).toBeGreaterThan(0)
    expect(screen.getByText('Đang tải danh sách sự kiện…')).toBeInTheDocument()
    expect(screen.queryByText(/Hiển thị \d+ kết quả/)).not.toBeInTheDocument()
  })

  it('lỗi tải danh sách → error state có nút thử lại và retry hoạt động', async () => {
    setMockEventServiceError(true)
    renderDiscovery()

    const alert = await screen.findByRole('alert', {}, { timeout: 4000 })
    expect(alert).toHaveTextContent('Không thể tải danh sách sự kiện')

    // Sửa lỗi nguồn dữ liệu rồi bấm thử lại
    setMockEventServiceError(false)
    await userEvent.click(screen.getByRole('button', { name: 'Thử lại' }))

    expect(
      await screen.findByText('Hiển thị 10 kết quả', {}, { timeout: 4000 }),
    ).toBeInTheDocument()
  })
})

describe('EventDiscovery — search', () => {
  it('search theo tiêu đề lọc đúng kết quả', async () => {
    renderDiscovery()
    await screen.findByText('Hiển thị 10 kết quả', {}, { timeout: 4000 })

    await userEvent.type(searchBox(), 'Green Day')

    expect(await screen.findByText('Hiển thị 1 kết quả', {}, { timeout: 4000 })).toBeInTheDocument()
    expect(cardHeadings().every((title) => title.includes('Green Day'))).toBe(true)
  })

  it('search không phân biệt hoa/thường', async () => {
    renderDiscovery()
    await screen.findByText('Hiển thị 10 kết quả', {}, { timeout: 4000 })

    await userEvent.type(searchBox(), 'CẦU LÔNG')

    expect(await screen.findByText('Hiển thị 1 kết quả', {}, { timeout: 4000 })).toBeInTheDocument()
    expect(cardHeadings()[0]).toContain('Giải cầu lông Mỹ Lan Open 2026')
  })
})

describe('EventDiscovery — filter, sort, URL', () => {
  it('filter danh mục bằng chip (aria-pressed)', async () => {
    renderDiscovery()
    await screen.findByText('Hiển thị 10 kết quả', {}, { timeout: 4000 })

    const sportsChip = screen.getByRole('button', { name: /^Thể thao/ })
    await userEvent.click(sportsChip)

    expect(sportsChip).toHaveAttribute('aria-pressed', 'true')
    expect(await screen.findByText('Hiển thị 2 kết quả', {}, { timeout: 4000 })).toBeInTheDocument()
    expect(screen.queryByRole('heading', { level: 3, name: /Green Day/ })).not.toBeInTheDocument()
  })

  it('kết hợp nhiều filter cùng lúc', async () => {
    renderDiscovery('/events?cat=CHARITY&avail=FULL_WAITLIST')

    expect(await screen.findByText('Hiển thị 1 kết quả', {}, { timeout: 4000 })).toBeInTheDocument()
    expect(cardHeadings().every((title) => title.includes('Green Day'))).toBe(true)
    expect(screen.queryByRole('heading', { level: 3, name: /hiến máu/ })).not.toBeInTheDocument()
  })

  it('khởi tạo bộ lọc từ URL search params', async () => {
    renderDiscovery('/events?cat=CHARITY&fmt=HYBRID')

    expect(await screen.findByText('Hiển thị 1 kết quả', {}, { timeout: 4000 })).toBeInTheDocument()
    expect(cardHeadings()[0]).toContain('Hoạt động thiện nguyện cộng đồng Trà Vinh')
  })

  it('empty state khi không có kết quả', async () => {
    renderDiscovery('/events?q=khongtontaikieu')

    expect(
      await screen.findByRole(
        'heading',
        { name: 'Không tìm thấy sự kiện phù hợp' },
        { timeout: 4000 },
      ),
    ).toBeInTheDocument()
  })

  it('reset toàn bộ bộ lọc → về danh sách đầy đủ và xóa URL params', async () => {
    renderDiscovery('/events?fmt=ONLINE&q=zzz')

    await screen.findByRole(
      'heading',
      { name: 'Không tìm thấy sự kiện phù hợp' },
      { timeout: 4000 },
    )
    await userEvent.click(screen.getByRole('button', { name: 'Đặt lại tất cả bộ lọc' }))

    expect(
      await screen.findByText('Hiển thị 10 kết quả', {}, { timeout: 4000 }),
    ).toBeInTheDocument()
    expect(screen.getByTestId('location-search').textContent).toBe('')
  })

  it('URL search params được cập nhật khi đổi filter và search', async () => {
    renderDiscovery()
    await screen.findByText('Hiển thị 10 kết quả', {}, { timeout: 4000 })

    await userEvent.click(screen.getByRole('button', { name: /^Văn hóa & Đời sống/ }))
    await waitFor(() =>
      expect(screen.getByTestId('location-search')).toHaveTextContent('cat=CULTURE'),
    )

    await userEvent.type(searchBox(), 'trà')
    await waitFor(() => {
      const search = screen.getByTestId('location-search').textContent ?? ''
      // URLSearchParams mã hóa dấu tiếng Việt (trà → tr%C3%A0) — decode trước khi so sánh
      expect(new URLSearchParams(search).get('q')).toBe('trà')
    })
  })

  it('sắp xếp: mặc định sự kiện gần nhất lên trước, đổi sort thì thứ tự đổi', async () => {
    renderDiscovery()
    await screen.findByText('Hiển thị 10 kết quả', {}, { timeout: 4000 })

    // Mặc định "Sắp diễn ra gần nhất" — chưa tính featured
    expect(cardHeadings()[0]).toContain('Tọa đàm Văn hóa đọc')
    expect(cardHeadings()[1]).toContain('Generative AI')

    await userEvent.selectOptions(screen.getByLabelText('Sắp xếp'), 'newest')

    await waitFor(
      () => {
        expect(cardHeadings()[0]).toContain('Hoạt động thiện nguyện cộng đồng Trà Vinh')
      },
      { timeout: 4000 },
    )
  })
})

describe('EventDiscovery — điều hướng & a11y', () => {
  it('click card → điều hướng tới trang chi tiết', async () => {
    renderDiscovery()
    await screen.findByText('Hiển thị 10 kết quả', {}, { timeout: 4000 })

    const links = screen.getAllByRole('link', { name: /Chiến dịch Mỹ Lan Green Day/ })
    await userEvent.click(links[0])

    expect(
      await screen.findByRole(
        'heading',
        { level: 1, name: /Chiến dịch Mỹ Lan Green Day/ },
        { timeout: 10000 },
      ),
    ).toBeInTheDocument()
  })

  it('không có interactive element lồng nhau', async () => {
    const { container } = renderDiscovery()
    await screen.findByText('Hiển thị 10 kết quả', {}, { timeout: 4000 })

    expect(container.querySelector('a button')).toBeNull()
    expect(container.querySelector('a a')).toBeNull()
    expect(container.querySelector('button a')).toBeNull()
    expect(container.querySelector('button button')).toBeNull()
  })

  it('bộ lọc mobile mở bằng ResponsiveSheet và áp dụng được filter', async () => {
    renderDiscovery()
    await screen.findByText('Hiển thị 10 kết quả', {}, { timeout: 4000 })

    await userEvent.click(screen.getByRole('button', { name: 'Mở bộ lọc nâng cao' }))
    const dialog = await screen.findByRole('dialog')
    expect(within(dialog).getByRole('heading', { name: 'Bộ lọc sự kiện' })).toBeInTheDocument()

    await userEvent.selectOptions(within(dialog).getByLabelText('Hình thức'), 'ONLINE')
    expect(await screen.findByText('Hiển thị 2 kết quả', {}, { timeout: 4000 })).toBeInTheDocument()

    await userEvent.click(within(dialog).getByRole('button', { name: 'Xem 2 kết quả' }))
    await waitFor(() => expect(screen.queryByRole('dialog')).not.toBeInTheDocument())
  })
})
