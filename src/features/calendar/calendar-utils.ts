import type { EventItem } from '@/features/events/event-types'
import { getVietnamDateParts } from '@/features/events/event-format'
import type { EventRegistration } from '@/features/events/registration/registration-types'
import type {
  MhcAttendanceStatus,
  MhcMeeting,
  MhcSession,
  MhcTrainingLog,
} from '@/features/mhc/mhc-types'

export type CalendarItemKind = 'EVENT' | 'CLUB' | 'MHC_MEETING' | 'EXTRA_TRAINING'

export interface CalendarItem {
  id: string
  title: string
  startAt: string
  endAt: string
  location: string
  kind: CalendarItemKind
  href: string
  status: 'CONFIRMED' | 'WAITLISTED' | 'COMPLETED' | 'CANCELLED'
  mhcRequired?: boolean
  attendanceStatus?: MhcAttendanceStatus | null
  allDay?: boolean
}

export function buildCalendarItems(
  events: EventItem[],
  registrations: EventRegistration[],
  sessions: MhcSession[],
  meetings: MhcMeeting[] = [],
  trainingLogs: MhcTrainingLog[] = [],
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

  const sessionItems = sessions.map((session): CalendarItem => ({
    id: `session-${session.id}`,
    title: session.title,
    startAt: session.startsAt,
    endAt: session.endsAt,
    location: session.location,
    kind: 'CLUB',
    href: session.mhcRequired ? '/mhc' : `/clubs/${session.clubId}`,
    status:
      session.status === 'CANCELLED'
        ? 'CANCELLED'
        : session.status === 'COMPLETED'
          ? 'COMPLETED'
          : 'CONFIRMED',
    mhcRequired: session.mhcRequired,
    attendanceStatus: session.attendanceStatus,
  }))

  const meetingItems = meetings.map((meeting): CalendarItem => ({
    id: `meeting-${meeting.id}`,
    title: meeting.title,
    startAt: meeting.startsAt,
    endAt: meeting.endsAt,
    location: meeting.location,
    kind: 'MHC_MEETING',
    href: '/mhc',
    status:
      meeting.status === 'CANCELLED'
        ? 'CANCELLED'
        : meeting.status === 'COMPLETED'
          ? 'COMPLETED'
          : 'CONFIRMED',
    mhcRequired: true,
    attendanceStatus: meeting.attendanceStatus,
  }))

  const trainingItems = trainingLogs.map((log): CalendarItem => {
    const startAt = `${log.trainingDate}T00:00:00+07:00`
    return {
      id: `training-${log.id}`,
      title: `Tập ngoài CLB: ${log.activity}`,
      startAt,
      endAt: startAt,
      location: log.location ?? 'Tại nhà',
      kind: 'EXTRA_TRAINING',
      href: '/mhc',
      status: 'COMPLETED',
      mhcRequired: false,
      allDay: true,
    }
  })

  return [...eventItems, ...sessionItems, ...meetingItems, ...trainingItems].sort((a, b) =>
    a.startAt.localeCompare(b.startAt),
  )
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

/** Ngày hiện tại theo múi giờ Việt Nam, không phụ thuộc múi giờ máy người dùng. */
export function getVietnamTodayParts(now: Date = new Date()) {
  const { year, month, day } = getVietnamDateParts(now.toISOString())
  return { year, month, day }
}

/** Tháng hiện tại theo múi giờ Việt Nam dùng cho cursor lịch. */
export function getVietnamTodayCursor(now: Date = new Date()) {
  const { year, month } = getVietnamTodayParts(now)
  return { year, monthIndex: month - 1 }
}

export function isSameVietnamDay(
  iso: string,
  target: { year: number; month: number; day: number },
): boolean {
  const parts = getIsoParts(iso)
  return parts.year === target.year && parts.month === target.month && parts.day === target.day
}
