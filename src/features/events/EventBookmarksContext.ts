import { createContext } from 'react'

import type { EventItem } from '@/features/events/event-types'

/** Chỉ cần id + cờ isSaved gốc — không phụ thuộc toàn bộ object event. */
export type EventBookmarkSeed = Pick<EventItem, 'id' | 'isSaved'>

export interface EventBookmarksApi {
  /**
   * Trạng thái saved của một sự kiện:
   * - Nếu người dùng đã toggle trong phiên → dùng giá trị override.
   * - Ngược lại → khởi tạo từ event.isSaved của mock data.
   */
  isSaved: (event: EventBookmarkSeed) => boolean
  /** Bật/tắt bookmark theo event.id; trả về trạng thái mới. */
  toggleSave: (event: EventBookmarkSeed) => boolean
}

/**
 * Bookmark theo event.id — chỉ ghi đè những event đã被人 toggle trong phiên.
 *
 * Vấn đề mà context này giải quyết: EventDetailPage chỉ đổi :eventId
 * (component không remount) nên state boolean local bị "kế thừa" từ event A
 * sang event B. Với Map override tra theo id, mỗi event có trạng thái riêng.
 * Không dùng thư viện state mới; sống trong memory, chưa persist localStorage.
 */
export const EventBookmarksContext = createContext<EventBookmarksApi | null>(null)
