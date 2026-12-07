import {
  Bell,
  CalendarDays,
  CheckCheck,
  Heart,
  HeartPulse,
  Megaphone,
  Settings2,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { useNotificationActions, useNotifications } from '@/features/engagement/engagement-query'
import type {
  EmployeeNotification,
  NotificationCategory,
} from '@/features/engagement/engagement-types'
import { cn } from '@/lib/cn'
import { useState } from 'react'

const FILTERS: Array<{ value: NotificationCategory | 'UNREAD' | undefined; label: string }> = [
  { value: undefined, label: 'Tất cả' },
  { value: 'UNREAD', label: 'Chưa đọc' },
  { value: 'EVENT', label: 'Sự kiện' },
  { value: 'CLUB', label: 'Câu lạc bộ' },
  { value: 'MHC', label: 'Hội MHC' },
  { value: 'APPRECIATION', label: 'Lời cảm ơn' },
]

export function NotificationsPage() {
  const [filter, setFilter] = useState<NotificationCategory | 'UNREAD' | undefined>()
  const notifications = useNotifications(filter)
  const allNotifications = useNotifications()
  const actions = useNotificationActions()
  const unreadCount = allNotifications.data?.filter((item) => !item.read).length ?? 0
  const latestNotification = allNotifications.data?.[0]

  return (
    <div className="mx-auto flex max-w-4xl flex-col gap-5">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-heading text-3xl font-bold text-navy">Thông báo</h1>
          <p className="mt-1 text-sm text-text-muted">
            {unreadCount} thông báo chưa đọc
            {latestNotification
              ? ` · Cập nhật gần nhất ${formatDate(latestNotification.createdAt)}`
              : ''}
          </p>
        </div>
        <div className="flex gap-2">
          <Button variant="ghost" size="sm" aria-label="Tùy chỉnh thông báo">
            <Settings2 aria-hidden="true" className="size-4" />
          </Button>
          <Button
            variant="secondary"
            size="sm"
            loading={actions.markAllRead.isPending}
            disabled={unreadCount === 0}
            onClick={() => actions.markAllRead.mutate()}
          >
            <CheckCheck aria-hidden="true" className="size-4" /> Đã đọc tất cả
          </Button>
        </div>
      </header>

      <nav aria-label="Lọc thông báo" className="flex gap-2 overflow-x-auto pb-1">
        {FILTERS.map((item) => (
          <button
            key={item.label}
            type="button"
            aria-pressed={filter === item.value}
            onClick={() => setFilter(item.value)}
            className={cn(
              'min-h-10 shrink-0 rounded-full px-4 text-sm font-bold',
              filter === item.value
                ? 'bg-primary text-white'
                : 'bg-surface text-text-muted hover:text-navy',
            )}
          >
            {item.label}
            {item.value === 'UNREAD' && unreadCount > 0 ? ` ${unreadCount}` : ''}
          </button>
        ))}
      </nav>

      {notifications.isLoading && (
        <div role="status" aria-label="Đang tải thông báo" className="space-y-3">
          <Skeleton className="h-36 rounded-xl" />
          <Skeleton className="h-36 rounded-xl" />
          <Skeleton className="h-36 rounded-xl" />
        </div>
      )}
      {notifications.isError && (
        <ErrorState
          title="Không tải được thông báo"
          description="Vui lòng thử lại sau."
          onRetry={() => void notifications.refetch()}
        />
      )}
      <div className="space-y-3">
        {notifications.data?.map((item) => (
          <NotificationCard
            key={item.id}
            item={item}
            onOpen={() => {
              if (!item.read) actions.markRead.mutate(item.id)
            }}
          />
        ))}
        {notifications.data?.length === 0 && (
          <div className="rounded-xl border border-dashed border-border bg-surface p-10 text-center">
            <Bell aria-hidden="true" className="mx-auto size-8 text-text-muted" />
            <p className="mt-3 font-bold text-navy">Không có thông báo phù hợp</p>
          </div>
        )}
      </div>

      <section className="flex items-center gap-4 rounded-xl bg-navy p-5 text-white">
        <Bell aria-hidden="true" className="size-8 shrink-0 text-gold" />
        <div>
          <h2 className="font-heading text-lg font-bold">Đồng bộ Teams & Tin nhắn</h2>
          <p className="mt-1 text-sm text-white/75">
            Nhận thông báo lịch họp, ca trực và điểm thưởng trực tiếp vào Microsoft Teams và SMS nội
            bộ.
          </p>
        </div>
        <span className="ml-auto rounded-full bg-teal px-3 py-1 text-xs font-bold">Đang bật</span>
      </section>
    </div>
  )
}

function NotificationCard({ item, onOpen }: { item: EmployeeNotification; onOpen: () => void }) {
  const Icon =
    item.category === 'APPRECIATION'
      ? Heart
      : item.category === 'EVENT'
        ? CalendarDays
        : item.category === 'CLUB'
          ? Users
          : item.category === 'MHC'
            ? HeartPulse
            : item.category === 'COMMUNITY'
              ? Megaphone
              : Bell
  return (
    <article
      className={cn(
        'relative rounded-xl border bg-surface p-4 shadow-card sm:p-5',
        !item.read ? 'border-primary/25' : 'border-border',
      )}
    >
      {!item.read && (
        <span
          aria-label="Chưa đọc"
          className="absolute right-4 top-4 size-2.5 rounded-full bg-primary"
        />
      )}
      <div className="flex gap-3">
        <span
          className={cn(
            'flex size-11 shrink-0 items-center justify-center rounded-full',
            item.category === 'APPRECIATION'
              ? 'bg-primary/10 text-primary'
              : 'bg-teal/10 text-teal',
          )}
        >
          <Icon aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0 flex-1 pr-3">
          <p className="text-xs font-semibold text-text-muted">{formatDate(item.createdAt)}</p>
          <h2 className="mt-1 font-heading text-base font-bold text-navy sm:text-lg">
            {item.title}
          </h2>
          <p className="mt-1 text-sm leading-relaxed text-text-muted">{item.description}</p>
          <Link
            to={item.href}
            onClick={onOpen}
            className="mt-3 inline-flex min-h-10 items-center rounded-lg bg-background px-4 text-sm font-bold text-navy hover:text-primary-strong"
          >
            {item.actionLabel}
          </Link>
        </div>
      </div>
    </article>
  )
}

function formatDate(value: string): string {
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}
