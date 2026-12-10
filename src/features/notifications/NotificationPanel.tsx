import * as DialogPrimitive from '@radix-ui/react-dialog'
import {
  ArrowUpRight,
  Bell,
  BellRing,
  CalendarDays,
  CheckCheck,
  ClipboardCheck,
  Heart,
  HeartPulse,
  Megaphone,
  Users,
  Volume2,
  VolumeX,
  X,
  type LucideIcon,
} from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/toast-context'
import { useNotificationActions, useNotifications } from '@/features/engagement/engagement-query'
import type {
  EmployeeNotification,
  NotificationCategory,
} from '@/features/engagement/engagement-types'
import { cn } from '@/lib/cn'
import {
  getBrowserNotificationPermission,
  isNotificationSoundEnabled,
  playNotificationChime,
  requestBrowserNotificationPermission,
  setNotificationSoundEnabled,
} from '@/lib/notification-sound'

type NotificationFilter = NotificationCategory | 'UNREAD' | undefined

const FILTERS: Array<{ value: NotificationFilter; label: string }> = [
  { value: undefined, label: 'Tất cả' },
  { value: 'UNREAD', label: 'Chưa đọc' },
  { value: 'SYSTEM', label: 'Phê duyệt' },
  { value: 'COMMUNITY', label: 'Tin tức' },
  { value: 'EVENT', label: 'Sự kiện' },
  { value: 'CLUB', label: 'CLB' },
  { value: 'MHC', label: 'Hội MHC' },
  { value: 'APPRECIATION', label: 'Lời cảm ơn' },
]

const CATEGORY_LABELS: Record<NotificationCategory, string> = {
  APPRECIATION: 'Lời cảm ơn',
  EVENT: 'Sự kiện',
  CLUB: 'Câu lạc bộ',
  COMMUNITY: 'Tin tức & Cộng đồng',
  MHC: 'Hội MHC',
  SYSTEM: 'Phê duyệt & Hệ thống',
}

function categoryIcon(category: NotificationCategory): LucideIcon {
  if (category === 'APPRECIATION') return Heart
  if (category === 'EVENT') return CalendarDays
  if (category === 'CLUB') return Users
  if (category === 'MHC') return HeartPulse
  if (category === 'COMMUNITY') return Megaphone
  if (category === 'SYSTEM') return ClipboardCheck
  return Bell
}

export interface NotificationPanelProps {
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * Trung tâm thông báo dạng drawer bên phải.
 * Panel giữ chiều rộng cố định trên desktop, toàn màn hình trên mobile;
 * danh sách và bộ lọc tự cuộn để không làm vỡ layout trang đang xem.
 */
export function NotificationPanel({ open, onOpenChange }: NotificationPanelProps) {
  const { toast } = useToast()
  const [filter, setFilter] = useState<NotificationFilter>()
  const [soundOn, setSoundOn] = useState<boolean>(() => isNotificationSoundEnabled())
  const [browserPerm, setBrowserPerm] = useState(() => getBrowserNotificationPermission())
  const notifications = useNotifications(filter)
  const allNotifications = useNotifications()
  const actions = useNotificationActions()
  const unreadCount = allNotifications.data?.filter((item) => !item.read).length ?? 0

  const toggleSound = () => {
    const next = !soundOn
    setSoundOn(next)
    setNotificationSoundEnabled(next)
    if (next) {
      playNotificationChime()
      toast('Đã bật âm thanh thông báo & tin nhắn mới.', { variant: 'success' })
    } else {
      toast('Đã tắt âm thanh thông báo.', { variant: 'info' })
    }
  }

  const enableBrowserNotifications = async () => {
    const perm = await requestBrowserNotificationPermission()
    setBrowserPerm(perm)
    if (perm === 'granted') {
      toast('Đã bật thông báo nổi trên trình duyệt!', { variant: 'success' })
    } else if (perm === 'denied') {
      toast('Trình duyệt đang chặn thông báo. Vui lòng cho phép trong cài đặt trình duyệt.', {
        variant: 'error',
      })
    }
  }

  const openNotification = (item: EmployeeNotification) => {
    if (!item.read) actions.markRead.mutate(item.id)
    onOpenChange(false)
  }

  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-overlay/40 backdrop-blur-[1px]" />
        <DialogPrimitive.Content className="fixed right-0 top-0 z-50 flex h-dvh w-full max-w-[420px] flex-col border-l border-border bg-surface shadow-overlay focus:outline-none">
          <div className="flex shrink-0 items-start justify-between gap-2 border-b border-border px-4 py-3.5">
            <div className="flex min-w-0 items-start gap-2.5">
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Bell aria-hidden="true" className="size-5" />
              </span>
              <div className="min-w-0">
                <DialogPrimitive.Title className="font-heading text-lg font-bold text-navy">
                  Thông báo
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="text-xs text-text-muted">
                  {unreadCount > 0
                    ? `${unreadCount} thông báo chưa đọc`
                    : 'Bạn đã đọc hết thông báo'}
                </DialogPrimitive.Description>
              </div>
            </div>
            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                aria-label={soundOn ? 'Tắt âm thanh thông báo' : 'Bật âm thanh thông báo'}
                title={soundOn ? 'Âm thanh đang bật (bấm để tắt)' : 'Âm thanh đang tắt (bấm để bật)'}
                onClick={toggleSound}
                className={cn(
                  'inline-flex size-9 items-center justify-center rounded-full transition-colors hover:bg-background',
                  soundOn ? 'text-teal' : 'text-text-muted',
                )}
              >
                {soundOn ? (
                  <Volume2 aria-hidden="true" className="size-4" />
                ) : (
                  <VolumeX aria-hidden="true" className="size-4" />
                )}
              </button>
              {browserPerm === 'default' && (
                <button
                  type="button"
                  aria-label="Bật thông báo trình duyệt"
                  title="Bật thông báo nổi trên trình duyệt khi có tin mới"
                  onClick={() => void enableBrowserNotifications()}
                  className="inline-flex size-9 items-center justify-center rounded-full text-primary transition-colors hover:bg-primary/10"
                >
                  <BellRing aria-hidden="true" className="size-4" />
                </button>
              )}
              <button
                type="button"
                aria-label="Đọc tất cả"
                title="Đọc tất cả"
                disabled={unreadCount === 0 || actions.markAllRead.isPending}
                onClick={() => actions.markAllRead.mutate()}
                className="inline-flex min-h-9 items-center gap-1 rounded-full px-2 text-xs font-bold text-primary-strong transition-colors hover:bg-primary/10 disabled:cursor-not-allowed disabled:text-text-muted disabled:opacity-60"
              >
                <CheckCheck aria-hidden="true" className="size-4" />
                <span className="hidden sm:inline">Đọc tất cả</span>
              </button>
              <DialogPrimitive.Close
                aria-label="Đóng thông báo"
                className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-background hover:text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <X aria-hidden="true" className="size-5" />
              </DialogPrimitive.Close>
            </div>
          </div>

          <div className="flex shrink-0 flex-wrap items-center gap-1.5 border-b border-border px-3 py-2">
            {FILTERS.map((item) => (
              <button
                key={item.label}
                type="button"
                aria-pressed={filter === item.value}
                onClick={() => setFilter(item.value)}
                className={cn(
                  'min-h-8 shrink-0 whitespace-nowrap rounded-full px-3 text-xs font-bold transition-colors',
                  filter === item.value
                    ? 'bg-primary text-white'
                    : 'bg-background text-text-muted hover:text-navy',
                )}
              >
                {item.label}
                {item.value === 'UNREAD' && unreadCount > 0 ? ` ${unreadCount}` : ''}
              </button>
            ))}
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto p-3">
            {notifications.isLoading && (
              <div role="status" aria-label="Đang tải thông báo" className="space-y-2">
                <Skeleton className="h-28 rounded-xl" />
                <Skeleton className="h-28 rounded-xl" />
                <Skeleton className="h-28 rounded-xl" />
              </div>
            )}

            {notifications.isError && (
              <div className="rounded-xl border border-border bg-background p-5 text-center">
                <p className="text-sm font-semibold text-error">Không tải được thông báo.</p>
                <button
                  type="button"
                  onClick={() => void notifications.refetch()}
                  className="mt-3 rounded-lg border border-border bg-surface px-4 py-2 text-sm font-bold text-navy hover:border-primary/40"
                >
                  Thử lại
                </button>
              </div>
            )}

            {notifications.data?.length === 0 && (
              <div className="rounded-xl border border-dashed border-border bg-background p-8 text-center">
                <Bell aria-hidden="true" className="mx-auto size-7 text-text-muted" />
                <p className="mt-3 text-sm font-bold text-navy">Không có thông báo phù hợp</p>
                <p className="mt-1 text-xs text-text-muted">
                  Các cập nhật mới sẽ xuất hiện tại đây.
                </p>
              </div>
            )}

            <div className="space-y-2">
              {notifications.data?.map((item) => {
                const Icon = categoryIcon(item.category)
                return (
                  <Link
                    key={item.id}
                    to={item.href}
                    onClick={() => openNotification(item)}
                    className={cn(
                      'group block rounded-xl border p-3 transition-colors',
                      item.read
                        ? 'border-border bg-surface hover:bg-background'
                        : 'border-primary/25 bg-primary/[0.04] hover:bg-primary/[0.07]',
                    )}
                  >
                    <div className="flex gap-3">
                      <span
                        className={cn(
                          'flex size-9 shrink-0 items-center justify-center rounded-full',
                          item.category === 'APPRECIATION'
                            ? 'bg-primary/10 text-primary'
                            : 'bg-teal/10 text-teal',
                        )}
                      >
                        <Icon aria-hidden="true" className="size-4" />
                      </span>
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[10px] font-bold uppercase tracking-wide text-text-muted">
                            {CATEGORY_LABELS[item.category]}
                          </span>
                          <span className="flex shrink-0 items-center gap-1.5 text-[11px] text-text-muted">
                            {formatNotificationTime(item.createdAt)}
                            {!item.read && (
                              <span
                                aria-label="Chưa đọc"
                                className="size-2 rounded-full bg-primary"
                              />
                            )}
                          </span>
                        </div>
                        <p className="mt-1 line-clamp-2 text-sm font-bold leading-snug text-navy">
                          {item.title}
                        </p>
                        <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-text-muted">
                          {item.description}
                        </p>
                        <span className="mt-2 inline-flex items-center gap-1 text-xs font-bold text-primary-strong">
                          {item.actionLabel}
                          <ArrowUpRight aria-hidden="true" className="size-3.5" />
                        </span>
                      </div>
                    </div>
                  </Link>
                )
              })}
            </div>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

function formatNotificationTime(value: string): string {
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  }).format(new Date(value))
}
