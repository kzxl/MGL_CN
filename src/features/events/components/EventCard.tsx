import { Award, Calendar, MapPin } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { CapacityIndicator } from '@/features/events/components/CapacityIndicator'
import { EventStatusBadge } from '@/features/events/components/EventStatusBadge'
import { formatFullDate, formatTimeRange } from '@/features/events/event-format'
import { EVENT_CATEGORY_LABELS, EVENT_FORMAT_LABELS } from '@/features/events/event-types'
import type { EventItem } from '@/features/events/event-types'
import { cn } from '@/lib/cn'

export interface EventCardProps {
  event: EventItem
  className?: string
}

/**
 * Card sự kiện (danh sách desktop).
 * Cấu trúc: title chứa Link "stretched" phủ toàn card bằng ::after —
 * KHÔNG lồng button trong link hay link trong button.
 */
export function EventCard({ event, className }: EventCardProps) {
  const hasPersonalStatus = event.registrationStatus !== 'NOT_REGISTERED'

  return (
    <article
      className={cn(
        'group relative flex flex-col overflow-hidden rounded-lg border border-border bg-surface shadow-card transition-shadow hover:shadow-card-hover',
        className,
      )}
    >
      <div className="relative h-44 overflow-hidden sm:h-48">
        <img
          src={event.imageUrl || '/assets/brand/event-default.webp'}
          alt={`Hình ảnh sự kiện ${event.title}`}
          width={640}
          height={352}
          loading="lazy"
          onError={(e) => {
            const target = e.currentTarget
            if (!target.src.endsWith('/assets/brand/event-default.webp')) {
              target.src = '/assets/brand/event-default.webp'
            }
          }}
          className="h-full w-full object-cover bg-muted/20"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-navy/60 via-navy/10 to-transparent"
        />
        <div className="absolute left-3 top-3 flex flex-wrap gap-1.5">
          <Badge variant="info" className="bg-surface/90 backdrop-blur-sm">
            {EVENT_CATEGORY_LABELS[event.category]}
          </Badge>
          <Badge variant="neutral" className="bg-surface/90 backdrop-blur-sm">
            {EVENT_FORMAT_LABELS[event.format]}
          </Badge>
        </div>
        <div className="absolute right-3 top-3">
          <EventStatusBadge
            status={hasPersonalStatus ? event.registrationStatus : event.availability}
            className="bg-surface/95 shadow-sm"
          />
        </div>
        <span className="absolute bottom-3 left-3 inline-flex items-center gap-1 rounded-md bg-navy/85 px-2 py-1 text-xs font-semibold text-white">
          <Award aria-hidden="true" className="size-3.5 text-gold" />
          {`+${event.engagementPoints} Điểm gắn kết`}
        </span>
      </div>

      <div className="flex flex-1 flex-col gap-2 p-4 sm:p-5">
        <p className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs font-semibold text-text-muted">
          <Calendar aria-hidden="true" className="size-4 shrink-0 text-primary" />
          <span className="text-navy">{formatFullDate(event.startAt)}</span>
          <span aria-hidden="true">•</span>
          <span>{formatTimeRange(event.startAt, event.endAt)}</span>
        </p>

        <h3 className="font-heading text-base font-bold leading-snug text-navy">
          <Link
            to={`/events/${event.id}`}
            className={cn(
              'transition-colors hover:text-primary-strong',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
              /* Link phủ toàn card — chỉ interactive element duy nhất */
              'after:absolute after:inset-0 after:content-[""]',
            )}
          >
            <span className="line-clamp-2">{event.title}</span>
          </Link>
        </h3>

        <p className="flex items-start gap-1.5 text-sm text-text-muted">
          <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-teal" />
          <span className="line-clamp-1">{event.locationName}</span>
        </p>

        <div className="mt-auto flex flex-col gap-3 border-t border-border pt-3">
          <CapacityIndicator event={event} />
          <div className="flex items-center justify-between gap-2 text-xs">
            <span className="shrink-0 text-text-muted">Chủ trì</span>
            <span className="line-clamp-1 font-medium text-text">{event.organizer}</span>
          </div>
          {/* Trang trí — điều hướng do stretched link đảm nhiệm (aria-hidden vì trùng mục đích) */}
          <span
            aria-hidden="true"
            className="pointer-events-none inline-flex h-10 items-center justify-center rounded-lg bg-primary/10 px-4 text-sm font-bold text-primary-strong"
          >
            Xem chi tiết
          </span>
        </div>
      </div>
    </article>
  )
}
