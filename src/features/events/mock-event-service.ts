import type { EventFilters, EventService } from '@/features/events/event-service'
import { applyEventFilters } from '@/features/events/event-filters'
import { MOCK_EVENTS } from '@/features/events/mock-events-data'
import { applyRegistrationOverlay } from '@/features/events/registration/registration-overlay'
import { loadRegistrations } from '@/features/events/registration/registration-storage'
import type { EventItem } from '@/features/events/event-types'

/**
 * Mock service — giả lập độ trễ mạng 250–500ms để kiểm tra loading states.
 * Khi có API thật, chỉ cần setEventService(<implementation mới>).
 */

/** Test/QA hook: buộc mọi query lỗi để kiểm tra error state — KHÔNG dùng trong UI production. */
let forceError = false
export function setMockEventServiceError(next: boolean): void {
  forceError = next
}

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

async function simulateNetwork(): Promise<void> {
  if (forceError) {
    await delay(250)
    throw new Error('Không thể tải danh sách sự kiện. Mất kết nối tới máy chủ nội bộ.')
  }
  await delay(250 + Math.random() * 250)
}

export const mockEventService: EventService = {
  async getEvents(filters: EventFilters): Promise<EventItem[]> {
    await simulateNetwork()
    // Overlay registration records (đọc storage mỗi lần fetch — idempotent,
    // không mutate MOCK_EVENTS): CTA/badge/count luôn phản ánh trạng thái mới nhất.
    const events = applyRegistrationOverlay(MOCK_EVENTS, loadRegistrations())
    return applyEventFilters(events, filters)
  },

  async getFeaturedEvent(): Promise<EventItem | null> {
    await simulateNetwork()
    const events = applyRegistrationOverlay(MOCK_EVENTS, loadRegistrations())
    return events.find((event) => event.isFeatured) ?? null
  },

  async getEventById(eventId: string): Promise<EventItem | null> {
    await simulateNetwork()
    const events = applyRegistrationOverlay(MOCK_EVENTS, loadRegistrations())
    return events.find((event) => event.id === eventId) ?? null
  },
}
