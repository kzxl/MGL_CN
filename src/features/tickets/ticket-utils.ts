import type { EventItem } from '@/features/events/event-types'
import type { EventRegistration } from '@/features/events/registration/registration-types'

/** Registration đã join với event — đơn vị dữ liệu của My Tickets. */
export interface TicketView {
  registration: EventRegistration
  event: EventItem
}

/** Nhóm tab của trang Vé của tôi. */
export type TicketGroup = 'upcoming' | 'waitlist' | 'past' | 'cancelled'

const ACTIVE_ORDER: Record<string, number> = { REGISTERED: 0, CHECKED_IN: 1, WAITLISTED: 2 }

/** Gắn registration với event — record không có event (đã gỡ) bị loại. */
export function joinTickets(registrations: EventRegistration[], events: EventItem[]): TicketView[] {
  const eventById = new Map(events.map((event) => [event.id, event]))
  const joined: TicketView[] = []
  for (const registration of registrations) {
    const event = eventById.get(registration.eventId)
    if (event) joined.push({ registration, event })
  }
  return joined
}

function isEventOver(event: EventItem): boolean {
  return event.status === 'COMPLETED' || event.status === 'CANCELLED'
}

/** Phân nhóm theo trạng thái vé và trạng thái sự kiện. */
export function groupTickets(tickets: TicketView[], group: TicketGroup): TicketView[] {
  const filtered = tickets.filter(({ registration, event }) => {
    switch (group) {
      case 'cancelled':
        return registration.status === 'CANCELLED'
      case 'waitlist':
        return registration.status === 'WAITLISTED' && !isEventOver(event)
      case 'past':
        return (
          registration.status !== 'CANCELLED' &&
          registration.status !== 'WAITLISTED' &&
          isEventOver(event)
        )
      case 'upcoming':
      default:
        return (
          registration.status !== 'CANCELLED' &&
          registration.status !== 'WAITLISTED' &&
          !isEventOver(event)
        )
    }
  })

  // Sắp xếp theo ngày sự kiện: upcoming tăng dần, còn lại giảm dần
  const direction = group === 'upcoming' || group === 'waitlist' ? 1 : -1
  return filtered.sort((a, b) => direction * a.event.startAt.localeCompare(b.event.startAt))
}

export function ticketStatusRank(status: EventRegistration['status']): number {
  return ACTIVE_ORDER[status] ?? 9
}
