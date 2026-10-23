import { cn } from '@/lib/cn'
import { getRemainingSpots } from '@/features/events/event-types'
import type { EventItem } from '@/features/events/event-types'

export interface CapacityIndicatorProps {
  event: EventItem
  className?: string
}

/**
 * Thanh tiến độ sức chứa + text trạng thái.
 * Text luôn mô tả trạng thái (không chỉ màu sắc).
 */
export function CapacityIndicator({ event, className }: CapacityIndicatorProps) {
  const remaining = getRemainingSpots(event)
  const percent = Math.min(Math.round((event.registeredCount / event.capacity) * 100), 100)

  let label: string
  let tone: string
  let barTone: string

  if (event.status === 'CANCELLED') {
    label = 'Sự kiện đã hủy'
    tone = 'text-error'
    barTone = 'bg-error'
  } else if (event.status === 'COMPLETED') {
    label = 'Sự kiện đã kết thúc'
    tone = 'text-text-muted'
    barTone = 'bg-border'
  } else if (event.availability === 'REGISTRATION_CLOSED') {
    label = 'Đã đóng đăng ký'
    tone = 'text-text-muted'
    barTone = 'bg-border'
  } else if (event.availability === 'FULL_WAITLIST') {
    label = `Đã đầy · ${event.waitlistCount} người đang chờ`
    tone = 'text-warning'
    barTone = 'bg-primary'
  } else if (event.availability === 'ALMOST_FULL') {
    label = `Còn ${remaining}/${event.capacity} suất`
    tone = 'text-primary-strong'
    barTone = 'bg-primary'
  } else {
    label = `Còn ${remaining}/${event.capacity} suất`
    tone = 'text-teal'
    barTone = 'bg-teal'
  }

  return (
    <div className={cn('flex flex-col gap-1', className)}>
      <div className="flex items-center justify-between gap-2 text-xs">
        <span className="text-text-muted">Tình trạng chỗ</span>
        <span className={cn('font-semibold', tone)}>{label}</span>
      </div>
      <div aria-hidden="true" className="h-2 w-full overflow-hidden rounded-full bg-border/70">
        <div
          className={cn('h-full rounded-full transition-[width]', barTone)}
          style={{ width: `${percent}%` }}
        />
      </div>
    </div>
  )
}
