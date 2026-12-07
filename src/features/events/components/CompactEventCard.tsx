import { Calendar, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'

import { EventStatusBadge } from '@/features/events/components/EventStatusBadge'
import { formatFullDate, formatTimeRange } from '@/features/events/event-format'
import type { EventItem } from '@/features/events/event-types'
import { cn } from '@/lib/cn'

export interface CompactEventCardProps {
  event: EventItem
  className?: string
}

/** Card sự kiện dạng ngang — dùng cho danh sách mobile. */
export function CompactEventCard({ event, className }: CompactEventCardProps) {
  const hasPersonalStatus = event.registrationStatus !== 'NOT_REGISTERED'
  const spotsLeft =
    event.availability === 'AVAILABLE' || event.availability === 'ALMOST_FULL'
      ? `Còn ${Math.max(event.capacity - event.registeredCount, 0)} suất`
      : null

  return (
    <article
      className={cn(
        'relative flex gap-3 overflow-hidden rounded-lg border border-border bg-surface p-3 shadow-card',
        className,
      )}
    >
      <img
        src={event.imageUrl || '/assets/brand/event-default.webp'}
        alt={`Hình ảnh sự kiện ${event.title}`}
        width={96}
        height={96}
        loading="lazy"
        onError={(e) => {
          const target = e.currentTarget
          if (!target.src.endsWith('/assets/brand/event-default.webp')) {
            target.src = '/assets/brand/event-default.webp'
          }
        }}
        className="h-20 w-20 shrink-0 rounded-md object-cover bg-muted/20 sm:h-24 sm:w-24"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-1">
        <p className="flex items-center gap-1.5 text-xs font-semibold text-text-muted">
          <Calendar aria-hidden="true" className="size-3.5 shrink-0 text-primary" />
          <span className="text-navy">{formatFullDate(event.startAt)}</span>
          <span aria-hidden="true">•</span>
          <span>{formatTimeRange(event.startAt, event.endAt)}</span>
        </p>

        <h3 className="font-heading text-sm font-bold leading-snug text-navy">
          <Link
            to={`/events/${event.id}`}
            className={cn(
              'transition-colors hover:text-primary-strong',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
              'after:absolute after:inset-0 after:content-[""]',
            )}
          >
            <span className="line-clamp-2">{event.title}</span>
          </Link>
        </h3>

        <p className="flex items-center gap-1 text-xs text-text-muted">
          <MapPin aria-hidden="true" className="size-3.5 shrink-0" />
          <span className="truncate">{event.locationName}</span>
        </p>

        <div className="mt-auto flex flex-wrap items-center gap-1.5 pt-1">
          <EventStatusBadge
            status={hasPersonalStatus ? event.registrationStatus : event.availability}
            className="bg-surface"
          />
          <span className="text-xs font-semibold text-teal">
            {`+${event.engagementPoints} Điểm gắn kết`}
          </span>
          {spotsLeft && <span className="text-xs font-medium text-text-muted">{spotsLeft}</span>}
        </div>
      </div>
    </article>
  )
}
