import { ENGAGEMENT_POINT_VALUES } from '@/features/engagement/engagement-points'
import { apiRequest } from '@/lib/api-client'
import { applyEventFilters } from './event-filters'
import type { EventFilters, EventService } from './event-service'
import type { EventItem } from './event-types'

export interface ApiEvent {
  id: string
  title: string
  category: EventItem['category']
  start_at: string
  end_at: string
  location: string
  capacity: number
  registered_count: number
  description: string
  status: 'DRAFT' | 'PUBLISHED' | 'CANCELLED'
  image_url?: string | null
}
interface ApiRegistrationSummary {
  event_id: string
  status: 'REGISTERED' | 'WAITLISTED' | 'CANCELLED' | 'CHECKED_IN'
}
/** Suy ra trạng thái/tình trạng từ thời gian thay vì tin status lưu trong DB. */
export function mapEvent(row: ApiEvent, now: Date = new Date()): EventItem {
  const current = now.getTime()
  const startAt = new Date(row.start_at).getTime()
  const endAt = new Date(row.end_at).getTime()
  const status: EventItem['status'] =
    row.status === 'CANCELLED'
      ? 'CANCELLED'
      : endAt <= current
        ? 'COMPLETED'
        : startAt <= current
          ? 'ONGOING'
          : 'UPCOMING'
  const availability: EventItem['availability'] =
    row.status === 'CANCELLED' || current >= startAt
      ? 'REGISTRATION_CLOSED'
      : row.registered_count >= row.capacity
        ? 'FULL_WAITLIST'
        : 'AVAILABLE'
  return {
    id: row.id,
    title: row.title,
    shortDescription: row.description,
    description: row.description,
    category: row.category,
    format: 'OFFLINE',
    startAt: row.start_at,
    endAt: row.end_at,
    registrationDeadline: row.start_at,
    publishedAt: row.start_at,
    locationName: row.location,
    locationAddress: row.location,
    organizer: 'Ban Văn hóa Doanh nghiệp',
    hostDepartment: 'Ban Văn hóa Doanh nghiệp',
    imageUrl: row.image_url || '/assets/brand/event-default.webp',
    capacity: row.capacity,
    registeredCount: row.registered_count,
    waitlistCount: 0,
    engagementPoints: ENGAGEMENT_POINT_VALUES.event,
    tags: [],
    status,
    availability,
    registrationStatus: 'NOT_REGISTERED',
    isFeatured: false,
    isSaved: false,
    agenda: [],
    highlights: [],
    participationRequirements: [],
    benefits: [],
    contact: { name: 'Ban Văn hóa Doanh nghiệp', role: 'Ban tổ chức', phone: '8888' },
    relatedEventIds: [],
  }
}
async function all() {
  const [eventsResponse, registrationsResponse] = await Promise.all([
    apiRequest<{ data: ApiEvent[] }>('/events'),
    apiRequest<{ data: ApiRegistrationSummary[] }>('/registrations/me'),
  ])
  const registrationByEvent = new Map(
    registrationsResponse.data.map((item) => [item.event_id, item.status]),
  )
  return eventsResponse.data
    .filter((item) => item.status !== 'DRAFT')
    .map((item) => mapEvent(item))
    .map((event) => {
      const status = registrationByEvent.get(event.id)
      return {
        ...event,
        registrationStatus:
          status === 'REGISTERED' || status === 'CHECKED_IN'
            ? ('REGISTERED' as const)
            : status === 'WAITLISTED'
              ? ('WAITLISTED' as const)
              : ('NOT_REGISTERED' as const),
      }
    })
}
export const apiEventService: EventService = {
  async getEvents(filters: EventFilters) {
    const items = await all()
    return applyEventFilters(items, filters)
  },
  async getFeaturedEvent() {
    return (await all())[0] ?? null
  },
  async getEventById(eventId: string) {
    try {
      return (await all()).find((event) => event.id === eventId) ?? null
    } catch {
      return null
    }
  },
}
