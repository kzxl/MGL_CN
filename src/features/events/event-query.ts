import { useQuery } from '@tanstack/react-query'

import type { EventFilters } from '@/features/events/event-service'
import { getEventService } from '@/features/events/event-service'
import type { EventItem } from '@/features/events/event-types'

/** Query keys thống nhất — đổi sang API thật chỉ cần giữ shape này. */
export const eventKeys = {
  all: ['events'] as const,
  list: (filters: EventFilters) => ['events', 'list', filters] as const,
  featured: () => ['events', 'featured'] as const,
  detail: (eventId: string) => ['events', 'detail', eventId] as const,
}

/** Danh sách sự kiện theo bộ lọc. */
export function useEventList(filters: EventFilters) {
  return useQuery({
    queryKey: eventKeys.list(filters),
    queryFn: () => getEventService().getEvents(filters),
  })
}

/** Toàn bộ sự kiện (không lọc) — dùng cho thống kê và số lượng chip danh mục. */
export function useAllEvents() {
  return useQuery({
    queryKey: eventKeys.list({ ...BLANK_FILTERS }),
    queryFn: () => getEventService().getEvents(BLANK_FILTERS),
  })
}

const BLANK_FILTERS: EventFilters = {
  q: '',
  category: '',
  time: '',
  location: '',
  availability: '',
  format: '',
  sort: 'soonest',
}

/** Sự kiện nổi bật. */
export function useFeaturedEvent() {
  return useQuery({
    queryKey: eventKeys.featured(),
    queryFn: () => getEventService().getFeaturedEvent(),
  })
}

/** Chi tiết một sự kiện. Trả về null khi id không tồn tại. */
export function useEventDetail(eventId: string | undefined) {
  return useQuery({
    queryKey: eventKeys.detail(eventId ?? ''),
    queryFn: () => getEventService().getEventById(eventId ?? ''),
    enabled: Boolean(eventId),
  })
}

export type { EventItem }
