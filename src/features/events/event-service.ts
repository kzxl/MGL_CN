import { mockEventService } from '@/features/events/mock-event-service'
import { apiEventService } from '@/features/events/api-event-service'
import { isApiMode } from '@/lib/api-client'
import type { EventItem } from '@/features/events/event-types'

/** Bộ lọc tối thiểu mà UI gửi xuống service. */
export interface EventFilters {
  /** Từ khóa tìm kiếm — tìm theo title/organizer/category/location/tags */
  q: string
  /** '' = mọi danh mục */
  category: string
  /** '' = mọi thời gian */
  time: string
  /** '' = mọi địa điểm */
  location: string
  /** '' = mọi trạng thái */
  availability: string
  /** '' = mọi hình thức */
  format: string
  sort: string
}

/**
 * Interface độc lập giữa UI và nguồn dữ liệu.
 * Khi có API thật, chỉ cần cung cấp implementation mới qua setEventService —
 * component và query không đổi.
 */
export interface EventService {
  getEvents(filters: EventFilters): Promise<EventItem[]>
  getFeaturedEvent(): Promise<EventItem | null>
  getEventById(eventId: string): Promise<EventItem | null>
}

let currentService: EventService = isApiMode() ? apiEventService : mockEventService

export function getEventService(): EventService {
  return currentService
}

/** Thay nguồn dữ liệu (API thật trong tương lai / service giả trong test). */
export function setEventService(service: EventService): void {
  currentService = service
}

/** Trả về mock mặc định — dùng trong test để dọn state toàn cục. */
export function resetEventService(): void {
  currentService = mockEventService
}
