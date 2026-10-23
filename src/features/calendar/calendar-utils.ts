import type { ClubItem } from '@/features/clubs/club-types'
import type { EventItem } from '@/features/events/event-types'
import { getVietnamDateParts } from '@/features/events/event-format'
import type { EventRegistration } from '@/features/events/registration/registration-types'

export type CalendarItemKind = 'EVENT' | 'CLUB'

export interface CalendarItem {
  id: string
  title: string
  startAt: string
  endAt: string
  location: string
  kind: CalendarItemKind
  href: string
  status: 'CONFIRMED' | 'WAITLISTED' | 'COMPLETED' | 'CANCELLED'
}

export function buildCalendarItems(
  events: EventItem[],
  registrations: EventRegistration[],
  clubs: ClubItem[],
): CalendarItem[] {
  const registrationByEvent = new Map(registrations.map((item) => [item.eventId, item]))
  const eventItems = events
    .filter(
      (event) => registrationByEvent.has(event.id) || event.registrationStatus === 'REGISTERED',
    )
    .map((event): CalendarItem => {
      const registration = registrationByEvent.get(event.id)
      const status =
        event.status === 'CANCELLED'
          ? 'CANCELLED'
          : event.status === 'COMPLETED'
            ? 'COMPLETED'
            : registration?.status === 'WAITLISTED'
              ? 'WAITLISTED'
              : 'CONFIRMED'
      return {
        id: `event-${event.id}`,
        title: event.title,
        startAt: event.startAt,
        endAt: event.endAt,
        location: event.locationName,
        kind: 'EVENT',
        href: `/events/${event.id}`,
        status,
      }
    })

  const clubItems = clubs
    .filter((club) => club.isJoined)
    .flatMap((club): CalendarItem[] => [
      {
        id: `club-${club.id}-1`,
        title: `Sinh hoạt ${club.name}`,
        startAt: '2026-10-06T17:45:00+07:00',
        endAt: '2026-10-06T19:15:00+07:00',
        location: club.location,
        kind: 'CLUB',
        href: `/clubs/${club.id}`,
        status: 'CONFIRMED',
      },
      {
        id: `club-${club.id}-2`,
        title: `Buổi tập ${club.name}`,
        startAt: '2026-10-22T17:45:00+07:00',
        endAt: '2026-10-22T19:15:00+07:00',
        location: club.location,
        kind: 'CLUB',
        href: `/clubs/${club.id}`,
        status: 'CONFIRMED',
      },
    ])

  return [...eventItems, ...clubItems].sort((a, b) => a.startAt.localeCompare(b.startAt))
}

export function getMonthGrid(year: number, monthIndex: number): Array<number | null> {
  const firstWeekday = new Date(Date.UTC(year, monthIndex, 1)).getUTCDay()
  const mondayOffset = (firstWeekday + 6) % 7
  const days = new Date(Date.UTC(year, monthIndex + 1, 0)).getUTCDate()
  return [
    ...Array.from<null>({ length: mondayOffset }).fill(null),
    ...Array.from({ length: days }, (_, index) => index + 1),
  ]
}

export function getIsoParts(iso: string) {
  const { year, month, day, hhmm } = getVietnamDateParts(iso)
  return { year, month, day, time: hhmm }
}
