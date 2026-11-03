import { afterEach, describe, expect, it, vi } from 'vitest'

import { apiEventService } from '@/features/events/api-event-service'
import type { EventFilters } from '@/features/events/event-service'

const BASE_FILTERS: EventFilters = {
  q: '',
  category: '',
  time: '',
  location: '',
  availability: '',
  format: '',
  sort: 'soonest',
}

const API_EVENTS = [
  {
    id: 'event-sports',
    title: 'Giải cầu lông Mỹ Lan Open 2026',
    category: 'SPORTS',
    start_at: '2026-11-21T07:30:00+07:00',
    end_at: '2026-11-21T16:30:00+07:00',
    location: 'Nhà thi đấu Đa năng Mỹ Lan',
    capacity: 96,
    registered_count: 80,
    description: 'Giải đấu nội bộ kết nối các khối.',
    status: 'PUBLISHED',
  },
  {
    id: 'event-learning',
    title: 'Workshop ứng dụng Generative AI',
    category: 'LEARNING',
    start_at: '2026-12-04T14:00:00+07:00',
    end_at: '2026-12-04T16:30:00+07:00',
    location: 'Hội trường Sen Trắng',
    capacity: 50,
    registered_count: 50,
    description: 'Ứng dụng AI an toàn trong công việc.',
    status: 'PUBLISHED',
  },
  {
    id: 'event-culture',
    title: 'Ngày hội Văn hóa Mỹ Lan',
    category: 'CULTURE',
    start_at: '2026-09-15T08:00:00+07:00',
    end_at: '2026-09-15T17:00:00+07:00',
    location: 'Nhà thi đấu Đa năng Mỹ Lan',
    capacity: 30,
    registered_count: 10,
    description: 'Không gian văn hóa và kết nối.',
    status: 'PUBLISHED',
  },
  {
    id: 'event-draft',
    title: 'Sự kiện nháp',
    category: 'SPORTS',
    start_at: '2026-12-20T08:00:00+07:00',
    end_at: '2026-12-20T10:00:00+07:00',
    location: 'Nhà thi đấu Đa năng Mỹ Lan',
    capacity: 20,
    registered_count: 0,
    description: 'Không được hiển thị.',
    status: 'DRAFT',
  },
]

function jsonResponse(body: unknown) {
  return Promise.resolve(
    new Response(JSON.stringify(body), {
      status: 200,
      headers: { 'Content-Type': 'application/json' },
    }),
  )
}

function stubEventsApi() {
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string | URL | Request) => {
      const url = typeof input === 'string' ? input : input instanceof URL ? input.href : input.url
      if (url.endsWith('/events')) return jsonResponse({ data: API_EVENTS })
      if (url.endsWith('/registrations/me')) return jsonResponse({ data: [] })
      throw new Error(`Unexpected fetch: ${url}`)
    }),
  )
}

afterEach(() => {
  vi.unstubAllGlobals()
})

describe('apiEventService — bộ lọc sự kiện trên API thật', () => {
  it('áp dụng danh mục, thời gian, địa điểm, tình trạng và sắp xếp', async () => {
    stubEventsApi()

    const sports = await apiEventService.getEvents({ ...BASE_FILTERS, category: 'SPORTS' })
    expect(sports.map((event) => event.id)).toEqual(['event-sports'])

    const december = await apiEventService.getEvents({ ...BASE_FILTERS, time: '2026-12' })
    expect(december.map((event) => event.id)).toEqual(['event-learning'])

    const venue = await apiEventService.getEvents({
      ...BASE_FILTERS,
      location: 'Nhà thi đấu Đa năng Mỹ Lan',
    })
    expect(venue.map((event) => event.id)).toHaveLength(2)
    expect(venue.map((event) => event.id)).not.toContain('event-learning')

    const full = await apiEventService.getEvents({
      ...BASE_FILTERS,
      availability: 'FULL_WAITLIST',
    })
    expect(full.map((event) => event.id)).toEqual(['event-learning'])

    const newest = await apiEventService.getEvents({ ...BASE_FILTERS, sort: 'newest' })
    expect(newest.map((event) => event.id)).toEqual([
      'event-learning',
      'event-sports',
      'event-culture',
    ])
  })

  it('tìm kiếm và lọc "Tôi đã đăng ký" vẫn hoạt động', async () => {
    stubEventsApi()
    const search = await apiEventService.getEvents({ ...BASE_FILTERS, q: 'workshop' })
    expect(search.map((event) => event.id)).toEqual(['event-learning'])
    const registered = await apiEventService.getEvents({
      ...BASE_FILTERS,
      availability: 'REGISTERED_ME',
    })
    expect(registered).toEqual([])
  })
})
