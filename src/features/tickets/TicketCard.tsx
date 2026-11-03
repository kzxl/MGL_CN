import { Award, Calendar, CheckCircle2, Clock, MapPin, Ticket, XCircle } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { formatFullDate, formatTimeRange } from '@/features/events/event-format'
import { REGISTRATION_STATUS_LABELS } from '@/features/events/registration/registration-types'
import type { TicketView } from '@/features/tickets/ticket-utils'
import { cn } from '@/lib/cn'

export interface TicketCardProps {
  ticket: TicketView
  className?: string
}

const STATUS_ICON: Record<string, React.ReactNode> = {
  REGISTERED: <CheckCircle2 className="size-3.5" />,
  CHECKED_IN: <CheckCircle2 className="size-3.5" />,
  WAITLISTED: <Clock className="size-3.5" />,
  CANCELLED: <XCircle className="size-3.5" />,
}

const STATUS_VARIANT: Record<string, 'success' | 'warning' | 'neutral' | 'info'> = {
  REGISTERED: 'success',
  CHECKED_IN: 'info',
  WAITLISTED: 'warning',
  CANCELLED: 'neutral',
}

/**
 * Thẻ vé trong My Tickets — trạng thái bằng icon + text (không chỉ màu).
 * Hai link riêng (ticket detail, event detail) — không lồng interactive.
 */
export function TicketCard({ ticket, className }: TicketCardProps) {
  const { registration, event } = ticket
  const isCancelled = registration.status === 'CANCELLED'

  return (
    <article
      className={cn(
        'flex flex-col gap-3 rounded-lg border border-border bg-surface p-4 shadow-card',
        isCancelled && 'opacity-75',
        className,
      )}
    >
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div className="flex min-w-0 items-center gap-2">
          <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
            <Ticket aria-hidden="true" className="size-5" />
          </span>
          <div className="flex min-w-0 flex-col">
            <h3 className="font-heading text-sm font-bold leading-snug text-navy">
              <Link
                to={`/my-tickets/${registration.ticketId}`}
                className={cn(
                  'transition-colors hover:text-primary-strong',
                  'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                )}
              >
                {event.title}
              </Link>
            </h3>
            <span className="font-mono text-[11px] font-semibold tracking-wide text-text-muted">
              {(registration.shortCode ?? registration.ticketId.slice(0, 12)).toUpperCase()}
            </span>
          </div>
        </div>
        <Badge
          variant={STATUS_VARIANT[registration.status] ?? 'neutral'}
          icon={STATUS_ICON[registration.status]}
        >
          {REGISTRATION_STATUS_LABELS[registration.status]}
        </Badge>
      </div>

      <div className="flex flex-col gap-1 text-xs text-text-muted">
        <span className="flex items-center gap-1.5">
          <Calendar aria-hidden="true" className="size-3.5 shrink-0 text-primary" />
          {`${formatFullDate(event.startAt)} · ${formatTimeRange(event.startAt, event.endAt)}`}
        </span>
        <span className="flex items-center gap-1.5">
          <MapPin aria-hidden="true" className="size-3.5 shrink-0 text-teal" />
          {event.locationName}
        </span>
        <span className="flex items-center gap-1.5 font-semibold text-teal">
          <Award aria-hidden="true" className="size-3.5 shrink-0" />
          {`+${event.engagementPoints} Điểm gắn kết`}
        </span>
        {registration.status === 'WAITLISTED' && (
          <span className="font-semibold text-warning">
            {`Vị trí hàng chờ: #${registration.queuePosition ?? '?'}`}
          </span>
        )}
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
        <Link
          to={`/events/${event.id}`}
          className={cn(
            'inline-flex min-h-11 items-center rounded-lg border-[1.5px] border-navy px-4 text-xs font-semibold text-navy transition-colors hover:bg-navy hover:text-white',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
          )}
        >
          Xem chi tiết sự kiện
        </Link>
        <Link
          to={`/my-tickets/${registration.ticketId}`}
          className={cn(
            'inline-flex min-h-11 items-center rounded-lg bg-primary px-4 text-xs font-semibold text-white transition-colors hover:bg-primary-strong',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
          )}
        >
          Xem vé
        </Link>
      </div>
    </article>
  )
}
