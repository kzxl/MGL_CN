import { ArrowRight, Award, Bookmark, Calendar, Flame, MapPin, Users } from 'lucide-react'
import { Link } from 'react-router-dom'

import { useToast } from '@/components/ui/toast-context'
import { CapacityIndicator } from '@/features/events/components/CapacityIndicator'
import { EventStatusBadge } from '@/features/events/components/EventStatusBadge'
import { formatFullDate, formatTimeRange } from '@/features/events/event-format'
import { EVENT_CATEGORY_LABELS, EVENT_FORMAT_LABELS } from '@/features/events/event-types'
import type { EventItem } from '@/features/events/event-types'
import { useEventBookmarks } from '@/features/events/useEventBookmarks'
import { cn } from '@/lib/cn'

export interface FeaturedEventCardProps {
  event: EventItem
}

/**
 * Thẻ sự kiện nổi bật — hero 2 cột trên desktop, xếp chồng trên mobile.
 * bookmark là interactive element riêng, không nằm trong link nào.
 */
export function FeaturedEventCard({ event }: FeaturedEventCardProps) {
  const { toast } = useToast()
  const { isSaved, toggleSave } = useEventBookmarks()
  const saved = isSaved(event)
  const hasPersonalStatus = event.registrationStatus !== 'NOT_REGISTERED'

  const toggleSaveEvent = () => {
    const next = toggleSave(event)
    toast(
      next ? 'Đã lưu sự kiện nổi bật vào danh sách yêu thích.' : 'Đã hủy lưu sự kiện nổi bật.',
      {
        variant: next ? 'success' : 'info',
      },
    )
  }

  return (
    <article className="overflow-hidden rounded-xl border border-border bg-surface shadow-card">
      <div className="grid grid-cols-1 lg:grid-cols-2">
        {/* Hình ảnh + badge nổi */}
        <div className="relative min-h-[220px] sm:min-h-[280px] lg:min-h-full">
          <img
            src={event.imageUrl || '/assets/brand/event-default.webp'}
            alt={`Hình ảnh sự kiện nổi bật ${event.title}`}
            width={1024}
            height={768}
            onError={(e) => {
              const target = e.currentTarget
              if (!target.src.endsWith('/assets/brand/event-default.webp')) {
                target.src = '/assets/brand/event-default.webp'
              }
            }}
            className="absolute inset-0 h-full w-full object-cover bg-muted/20"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-navy/70 via-navy/20 to-transparent"
          />
          <div className="absolute left-4 top-4 flex flex-wrap gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-primary px-3 py-1.5 text-xs font-bold text-white shadow-sm">
              <Flame aria-hidden="true" className="size-3.5" />
              Sự kiện nổi bật trong tháng
            </span>
            <span className="rounded-full bg-surface/90 px-3 py-1.5 text-xs font-semibold text-navy backdrop-blur-sm">
              {EVENT_CATEGORY_LABELS[event.category]}
            </span>
          </div>
          <button
            type="button"
            aria-pressed={saved}
            aria-label="Lưu sự kiện nổi bật"
            onClick={toggleSaveEvent}
            className={cn(
              'absolute right-4 top-4 inline-flex size-11 items-center justify-center rounded-full bg-surface/90 shadow-sm backdrop-blur-sm transition-colors',
              'hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
              saved && 'text-primary',
            )}
          >
            <Bookmark aria-hidden="true" className={cn('size-5', saved && 'fill-current')} />
          </button>
          <span className="absolute bottom-4 left-4 inline-flex items-center gap-1.5 rounded-md bg-navy/85 px-3 py-1.5 text-xs font-semibold text-white">
            <Award aria-hidden="true" className="size-4 text-gold" />
            {`+${event.engagementPoints} Điểm gắn kết`}
          </span>
        </div>

        {/* Nội dung */}
        <div className="flex flex-col gap-4 p-5 sm:p-6 lg:p-8">
          <p className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm font-semibold text-text-muted">
            <Calendar aria-hidden="true" className="size-4 shrink-0 text-primary" />
            <span className="text-navy">{formatFullDate(event.startAt)}</span>
            <span aria-hidden="true">•</span>
            <span>{formatTimeRange(event.startAt, event.endAt)}</span>
          </p>

          <h2 className="font-heading text-xl font-bold leading-snug text-navy sm:text-2xl">
            <Link
              to={`/events/${event.id}`}
              className="transition-colors hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              {event.title}
            </Link>
          </h2>

          <p className="text-sm leading-relaxed text-text-muted">{event.shortDescription}</p>

          <dl className="grid grid-cols-1 gap-3 rounded-lg bg-background p-4 sm:grid-cols-2">
            <div className="flex items-start gap-2.5">
              <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-teal" />
              <div className="flex min-w-0 flex-col">
                <dt className="text-xs text-text-muted">Địa điểm</dt>
                <dd className="truncate text-sm font-semibold text-text">{event.locationName}</dd>
              </div>
            </div>
            <div className="flex items-start gap-2.5">
              <Users aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-teal" />
              <div className="flex min-w-0 flex-col">
                <dt className="text-xs text-text-muted">Đơn vị chủ trì</dt>
                <dd className="truncate text-sm font-semibold text-text">{event.organizer}</dd>
              </div>
            </div>
          </dl>

          <div className="flex flex-wrap items-center gap-2">
            <EventStatusBadge
              status={hasPersonalStatus ? event.registrationStatus : event.availability}
            />
            <span className="rounded-full bg-background px-3 py-1 text-xs font-semibold text-text-muted">
              {EVENT_FORMAT_LABELS[event.format]}
            </span>
          </div>

          <CapacityIndicator event={event} />

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <Link
              to={`/events/${event.id}`}
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-white transition-colors hover:bg-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Xem chi tiết sự kiện
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
            <Link
              to={`/events/${event.id}#sec-agenda`}
              className="inline-flex h-12 items-center justify-center rounded-lg border-[1.5px] border-navy px-5 text-sm font-semibold text-navy transition-colors hover:bg-navy hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Xem lịch trình
            </Link>
          </div>
        </div>
      </div>
    </article>
  )
}
