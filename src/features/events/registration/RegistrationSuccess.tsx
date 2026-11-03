import { Award, Calendar, CheckCircle2, ListChecks, MapPin, Users } from 'lucide-react'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { formatFullDate, formatTimeRange } from '@/features/events/event-format'
import { REGISTRATION_STATUS_LABELS } from '@/features/events/registration/registration-types'
import type { EventRegistration } from '@/features/events/registration/registration-types'
import type { EventItem } from '@/features/events/event-types'

export interface RegistrationSuccessProps {
  registration: EventRegistration
  event: EventItem
  onViewTicket: () => void
  onClose: () => void
  /** Mock — chỉ hiện toast, không tạo sự kiện lịch thật trong M4 */
  onAddCalendar: () => void
}

/** Nội dung thành công — bám thiết kế "Đăng ký thành công và vé desktop". */
export function RegistrationSuccess({
  registration,
  event,
  onViewTicket,
  onClose,
  onAddCalendar,
}: RegistrationSuccessProps) {
  const isWaitlist = registration.status === 'WAITLISTED'

  return (
    <div className="flex flex-col gap-4" data-testid="registration-success">
      {/* Banner chúc mừng */}
      <div className="relative overflow-hidden rounded-xl bg-gradient-to-r from-primary via-primary-strong to-error p-5 text-white">
        <span
          aria-hidden="true"
          className="absolute -right-6 -bottom-8 size-36 rounded-full bg-white/10 blur-2xl"
        />
        <div className="relative z-10 flex flex-col gap-3 md:flex-row md:items-center md:justify-between">
          <div className="flex flex-col gap-1">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-white/20 px-2.5 py-1 text-xs font-semibold backdrop-blur-sm">
              {isWaitlist ? (
                <ListChecks aria-hidden="true" className="size-3.5" />
              ) : (
                <CheckCircle2 aria-hidden="true" className="size-3.5" />
              )}
              {isWaitlist ? 'Đã vào danh sách chờ' : 'Xác nhận tham dự chính thức'}
            </span>
            <h2 className="font-heading text-xl font-bold">
              {isWaitlist ? 'Đã tham gia danh sách chờ!' : 'Bạn đã đăng ký thành công!'}
            </h2>
            <p className="text-sm text-white/90">
              {isWaitlist
                ? `Chúng tôi sẽ thông báo nếu có chỗ trống. Vị trí hiện tại: #${registration.queuePosition ?? '?'}`
                : 'Mã vé điện tử đã được cấp — đưa mã này cho nhân viên check-in tại sảnh.'}
            </p>
          </div>
          <div className="flex shrink-0 flex-col items-center rounded-xl bg-surface px-4 py-3 text-center shadow-md">
            <Award aria-hidden="true" className="size-6 text-primary" />
            <span className="font-heading text-xl font-bold text-primary">
              {`+${event.engagementPoints}`}
            </span>
            <span className="text-[11px] font-semibold uppercase tracking-wide text-text-muted">
              Điểm gắn kết
            </span>
          </div>
        </div>
      </div>

      {/* Thẻ vé điện tử */}
      <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-card">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border bg-background px-4 py-3">
          <div className="flex min-w-0 items-center gap-2">
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <Calendar aria-hidden="true" className="size-5" />
            </span>
            <div className="flex min-w-0 flex-col">
              <span className="truncate text-sm font-bold text-navy">{event.title}</span>
              <span className="text-xs text-text-muted">Vé điện tử Mỹ Lan Connect</span>
            </div>
          </div>
          <Badge variant={isWaitlist ? 'warning' : 'success'}>
            {REGISTRATION_STATUS_LABELS[registration.status]}
          </Badge>
        </div>

        <div className="grid grid-cols-1 gap-3 p-4 sm:grid-cols-2">
          <div className="flex flex-col">
            <span className="text-[11px] font-bold uppercase tracking-wide text-text-muted">
              Mã số tham dự
            </span>
            <span className="font-mono text-sm font-bold tracking-wider text-primary">
              {registration.shortCode ?? registration.ticketId.slice(0, 12).toUpperCase()}
            </span>
          </div>
          <div className="flex flex-col">
            <span className="text-[11px] font-bold uppercase tracking-wide text-text-muted">
              Người tham dự
            </span>
            <span className="text-sm font-semibold text-text">{registration.attendeeName}</span>
            <span className="text-xs text-text-muted">{registration.department}</span>
          </div>
          <div className="flex items-start gap-2 sm:col-span-2">
            <Calendar aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
            <div className="flex flex-col">
              <span className="text-sm font-semibold text-navy">
                {`${formatFullDate(event.startAt)} · ${formatTimeRange(event.startAt, event.endAt)}`}
              </span>
              <span className="flex items-center gap-1 text-xs text-text-muted">
                <MapPin aria-hidden="true" className="size-3.5" />
                {event.locationName}
              </span>
            </div>
          </div>
          <div className="flex items-start gap-2 sm:col-span-2">
            <Users aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-teal" />
            <span className="text-xs leading-relaxed text-text-muted">
              {registration.department}
            </span>
          </div>
        </div>
      </div>

      {/* Hành động */}
      <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
        <Button variant="ghost" onClick={onAddCalendar} className="sm:w-auto">
          Thêm vào lịch
        </Button>
        <Button variant="secondary" onClick={onClose} className="sm:w-auto">
          Về danh sách sự kiện
        </Button>
        <Button onClick={onViewTicket} className="sm:w-auto">
          {isWaitlist ? 'Xem vé trong danh sách chờ' : 'Xem vé của tôi'}
        </Button>
      </div>
    </div>
  )
}
