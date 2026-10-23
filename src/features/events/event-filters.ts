import {
  EVENT_CATEGORY_ORDER,
  EVENT_TIME_GROUPS,
  type EventCategory,
  type EventItem,
  type EventSort,
} from '@/features/events/event-types'
import type { EventFilters } from '@/features/events/event-service'

/** Giá trị mặc định — không ghi vào URL để giữ URL sạch. */
export const DEFAULT_FILTERS: EventFilters = {
  q: '',
  category: '',
  time: '',
  location: '',
  availability: '',
  format: '',
  sort: 'soonest',
}

const SORT_VALUES: EventSort[] = ['soonest', 'newest', 'mostRegistered', 'mostPoints']
const AVAILABILITY_VALUES = [
  'AVAILABLE',
  'ALMOST_FULL',
  'FULL_WAITLIST',
  'REGISTRATION_CLOSED',
  'REGISTERED_ME',
]
const FORMAT_VALUES = ['OFFLINE', 'ONLINE', 'HYBRID']

function readValidValue(params: URLSearchParams, key: string, allowed: readonly string[]): string {
  const raw = params.get(key)
  if (!raw) return ''
  return allowed.includes(raw) ? raw : ''
}

/** Đọc bộ lọc từ URL — giá trị không hợp lệ bị bỏ qua, không crash. */
export function filtersFromSearchParams(params: URLSearchParams): EventFilters {
  const sortRaw = params.get('sort')
  const sort =
    sortRaw && SORT_VALUES.includes(sortRaw as EventSort) ? sortRaw : DEFAULT_FILTERS.sort

  return {
    // Không trim khi đọc: input search là controlled value — trim sẽ cắt space
    // cuối mỗi keystroke làm reset input và mất ký tự tiếp theo (vd "Green Day" → "GreenDay").
    // normalizeSearchText() đã trim lúc so khớp.
    q: params.get('q') ?? '',
    category: readValidValue(params, 'cat', EVENT_CATEGORY_ORDER),
    time: readValidValue(params, 'time', EVENT_TIME_GROUPS),
    location: params.get('loc')?.trim() ?? '',
    availability: readValidValue(params, 'avail', AVAILABILITY_VALUES),
    format: readValidValue(params, 'fmt', FORMAT_VALUES),
    sort,
  }
}

/** Ghi bộ lọc vào URL — chỉ ghi giá trị khác mặc định. */
export function filtersToSearchParams(filters: EventFilters): URLSearchParams {
  const params = new URLSearchParams()
  if (filters.q) params.set('q', filters.q)
  if (filters.category) params.set('cat', filters.category)
  if (filters.time) params.set('time', filters.time)
  if (filters.location) params.set('loc', filters.location)
  if (filters.availability) params.set('avail', filters.availability)
  if (filters.format) params.set('fmt', filters.format)
  if (filters.sort !== DEFAULT_FILTERS.sort) params.set('sort', filters.sort)
  return params
}

/** Số bộ lọc đang áp dụng (gồm cả từ khóa tìm kiếm). */
export function countActiveFilters(filters: EventFilters): number {
  let count = 0
  if (filters.q) count += 1
  if (filters.category) count += 1
  if (filters.time) count += 1
  if (filters.location) count += 1
  if (filters.availability) count += 1
  if (filters.format) count += 1
  return count
}

/** Chuẩn hóa chuỗi tìm kiếm: không phân biệt hoa/thường, bỏ dấu cách thừa. */
export function normalizeSearchText(value: string): string {
  return value.trim().toLocaleLowerCase('vi')
}

/** Tìm theo title, organizer, category (nhãn), location và tags. */
export function matchesSearch(event: EventItem, query: string): boolean {
  const q = normalizeSearchText(query)
  if (!q) return true

  // Nhãn danh mục tiếng Việt cũng được tìm
  const haystack = [
    event.title,
    event.organizer,
    event.hostDepartment,
    event.locationName,
    event.locationAddress,
    ...event.tags,
  ]
    .join(' ')
    .toLocaleLowerCase('vi')

  return haystack.includes(q)
}

/** Lọc theo các điều kiện (không gồm sort). */
export function matchesFilters(event: EventItem, filters: EventFilters): boolean {
  if (!matchesSearch(event, filters.q)) return false
  if (filters.category && event.category !== (filters.category as EventCategory)) return false
  if (filters.time && !event.startAt.startsWith(filters.time)) return false
  if (filters.location && event.locationName !== filters.location) return false
  if (filters.availability) {
    if (filters.availability === 'REGISTERED_ME') {
      // Bộ lọc theo trạng thái cá nhân: "Tôi đã đăng ký"
      if (event.registrationStatus !== 'REGISTERED') return false
    } else if (event.availability !== filters.availability) {
      return false
    }
  }
  if (filters.format && event.format !== filters.format) return false
  return true
}

/**
 * Sắp xếp:
 * - soonest: tăng dần theo ngày diễn ra, sự kiện đã kết thúc/bị hủy xếp sau.
 * - newest: giảm dần theo ngày công bố.
 * - mostRegistered / mostPoints: giảm dần.
 */
export function sortEvents(events: EventItem[], sort: string): EventItem[] {
  const copy = [...events]
  switch (sort) {
    case 'newest':
      return copy.sort((a, b) => b.publishedAt.localeCompare(a.publishedAt))
    case 'mostRegistered':
      return copy.sort((a, b) => b.registeredCount - a.registeredCount)
    case 'mostPoints':
      return copy.sort((a, b) => b.engagementPoints - a.engagementPoints)
    case 'soonest':
    default: {
      const isActive = (event: EventItem) =>
        event.status === 'UPCOMING' || event.status === 'ONGOING'
      const active = copy.filter(isActive).sort((a, b) => a.startAt.localeCompare(b.startAt))
      const inactive = copy.filter((event) => !isActive(event))
      return [...active, ...inactive]
    }
  }
}

/** Lọc + sắp xếp — dùng bởi mock service và bất kỳ nguồn dữ liệu nào. */
export function applyEventFilters(events: EventItem[], filters: EventFilters): EventItem[] {
  return sortEvents(
    events.filter((event) => matchesFilters(event, filters)),
    filters.sort,
  )
}

/** Danh sách địa điểm duy nhất để tạo options cho bộ lọc. */
export function collectLocations(events: EventItem[]): string[] {
  return [...new Set(events.map((event) => event.locationName))].sort((a, b) =>
    a.localeCompare(b, 'vi'),
  )
}
