import type { ReactNode } from 'react'
import { Bell, CheckCircle2, Clock, Flame, Hourglass, Lock, Radio, XCircle } from 'lucide-react'

import { Badge } from '@/components/ui/Badge'
import type { BadgeVariant } from '@/components/ui/Badge'
import {
  AVAILABILITY_LABELS,
  EVENT_STATUS_LABELS,
  REGISTRATION_STATUS_LABELS,
} from '@/features/events/event-types'
import type {
  EmployeeRegistrationStatus,
  EventStatus,
  RegistrationAvailability,
} from '@/features/events/event-types'

export type DisplayableEventStatus =
  EventStatus | RegistrationAvailability | EmployeeRegistrationStatus

interface StatusPresentation {
  label: string
  variant: BadgeVariant
  icon: ReactNode
}

/**
 * Ánh xạ mọi trạng thái → nhãn tiếng Việt + icon.
 * Không chỉ dùng màu để mô tả trạng thái (mỗi badge luôn có icon + text).
 */
const STATUS_PRESENTATION: Record<DisplayableEventStatus, StatusPresentation> = {
  UPCOMING: {
    label: EVENT_STATUS_LABELS.UPCOMING,
    variant: 'info',
    icon: <Clock className="size-3.5" />,
  },
  ONGOING: {
    label: EVENT_STATUS_LABELS.ONGOING,
    variant: 'primary',
    icon: <Radio className="size-3.5" />,
  },
  COMPLETED: {
    label: EVENT_STATUS_LABELS.COMPLETED,
    variant: 'neutral',
    icon: <CheckCircle2 className="size-3.5" />,
  },
  CANCELLED: {
    label: EVENT_STATUS_LABELS.CANCELLED,
    variant: 'error',
    icon: <XCircle className="size-3.5" />,
  },
  AVAILABLE: {
    label: AVAILABILITY_LABELS.AVAILABLE,
    variant: 'success',
    icon: <CheckCircle2 className="size-3.5" />,
  },
  ALMOST_FULL: {
    label: AVAILABILITY_LABELS.ALMOST_FULL,
    variant: 'warning',
    icon: <Flame className="size-3.5" />,
  },
  FULL_WAITLIST: {
    label: AVAILABILITY_LABELS.FULL_WAITLIST,
    variant: 'neutral',
    icon: <Hourglass className="size-3.5" />,
  },
  REGISTRATION_CLOSED: {
    label: AVAILABILITY_LABELS.REGISTRATION_CLOSED,
    variant: 'neutral',
    icon: <Lock className="size-3.5" />,
  },
  NOT_REGISTERED: {
    label: REGISTRATION_STATUS_LABELS.NOT_REGISTERED,
    variant: 'neutral',
    icon: <Clock className="size-3.5" />,
  },
  REGISTERED: {
    label: REGISTRATION_STATUS_LABELS.REGISTERED,
    variant: 'success',
    icon: <CheckCircle2 className="size-3.5" />,
  },
  WAITLISTED: {
    label: REGISTRATION_STATUS_LABELS.WAITLISTED,
    variant: 'info',
    icon: <Hourglass className="size-3.5" />,
  },
  REMINDER_SET: {
    label: REGISTRATION_STATUS_LABELS.REMINDER_SET,
    variant: 'info',
    icon: <Bell className="size-3.5" />,
  },
}

export interface EventStatusBadgeProps {
  status: DisplayableEventStatus
  className?: string
}

/** Badge trạng thái sự kiện — hiển thị đúng tiếng Việt, luôn kèm icon. */
export function EventStatusBadge({ status, className }: EventStatusBadgeProps) {
  const presentation = STATUS_PRESENTATION[status]
  return (
    <Badge variant={presentation.variant} icon={presentation.icon} className={className}>
      {presentation.label}
    </Badge>
  )
}
