import { CalendarDays, ChevronLeft, ChevronRight, Clock3, List, MapPin } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { CenteredSpinner } from '@/components/ui/CenteredSpinner'
import { ErrorState } from '@/components/ui/ErrorState'
import { useAuth } from '@/features/auth/AuthContext'
import { useClubs } from '@/features/clubs/club-query'
import { useAllEvents } from '@/features/events/event-query'
import { formatFullDate, formatTimeRange } from '@/features/events/event-format'
import { useMyRegistrations } from '@/features/events/registration/registration-query'
import { cn } from '@/lib/cn'
import { buildCalendarItems, getIsoParts, getMonthGrid } from './calendar-utils'

const WEEKDAYS = ['T2', 'T3', 'T4', 'T5', 'T6', 'T7', 'CN']
const STATUS_LABEL = {
  CONFIRMED: 'Đã xác nhận',
  WAITLISTED: 'Chờ duyệt',
  COMPLETED: 'Đã tham gia',
  CANCELLED: 'Đã hủy',
} as const

export function CalendarPage() {
  const { user } = useAuth()
  const eventsQuery = useAllEvents()
  const registrationsQuery = useMyRegistrations(user?.id)
  const clubsQuery = useClubs({ q: '', category: '', joinedOnly: true })
  const [cursor, setCursor] = useState({ year: 2026, monthIndex: 9 })
  const [kind, setKind] = useState<'ALL' | 'EVENT' | 'CLUB'>('ALL')

  const items = useMemo(
    () =>
      buildCalendarItems(
        eventsQuery.data ?? [],
        registrationsQuery.data ?? [],
        clubsQuery.data ?? [],
      ),
    [clubsQuery.data, eventsQuery.data, registrationsQuery.data],
  )
  const visibleItems = items.filter((item) => {
    const parts = getIsoParts(item.startAt)
    return (
      parts.year === cursor.year &&
      parts.month === cursor.monthIndex + 1 &&
      (kind === 'ALL' || item.kind === kind)
    )
  })
  const grid = getMonthGrid(cursor.year, cursor.monthIndex)

  function changeMonth(delta: number) {
    const next = new Date(Date.UTC(cursor.year, cursor.monthIndex + delta, 1))
    setCursor({ year: next.getUTCFullYear(), monthIndex: next.getUTCMonth() })
  }

  if (eventsQuery.isPending || registrationsQuery.isPending || clubsQuery.isPending) {
    return <CenteredSpinner label="Đang tải lịch của bạn…" />
  }
  if (eventsQuery.isError || registrationsQuery.isError || clubsQuery.isError) {
    return <ErrorState title="Không thể tải lịch" description="Vui lòng thử tải lại trang." />
  }

  return (
    <div className="space-y-6">
      <header>
        <p className="mb-1 text-sm font-semibold text-teal">
          Lịch trình tập đoàn · Đồng bộ tự động
        </p>
        <h1 className="text-3xl font-bold text-navy">Lịch của tôi</h1>
        <p className="mt-2 text-sm text-text-muted">
          Theo dõi sự kiện đã đăng ký và lịch sinh hoạt câu lạc bộ của bạn.
        </p>
      </header>

      <Card className="p-4 md:p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <button
              aria-label="Tháng trước"
              onClick={() => changeMonth(-1)}
              className="rounded-lg p-2 hover:bg-background"
            >
              <ChevronLeft />
            </button>
            <h2 className="min-w-40 text-center text-xl font-bold text-navy">
              Tháng {cursor.monthIndex + 1}, {cursor.year}
            </h2>
            <button
              aria-label="Tháng sau"
              onClick={() => changeMonth(1)}
              className="rounded-lg p-2 hover:bg-background"
            >
              <ChevronRight />
            </button>
          </div>
          <button
            onClick={() => setCursor({ year: 2026, monthIndex: 9 })}
            className="rounded-lg border border-border px-4 py-2 text-sm font-semibold text-navy"
          >
            Hôm nay
          </button>
        </div>
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1" aria-label="Lọc loại lịch">
          {(
            [
              ['ALL', 'Tất cả'],
              ['EVENT', 'Sự kiện đã đăng ký'],
              ['CLUB', 'Sinh hoạt CLB'],
            ] as const
          ).map(([value, label]) => (
            <button
              key={value}
              aria-pressed={kind === value}
              onClick={() => setKind(value)}
              className={cn(
                'whitespace-nowrap rounded-full px-4 py-2 text-sm font-semibold',
                kind === value ? 'bg-primary text-white' : 'bg-background text-text-muted',
              )}
            >
              {label}
            </button>
          ))}
        </div>
      </Card>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <Card className="hidden p-4 md:block">
          <div className="grid grid-cols-7 text-center text-xs font-bold text-text-muted">
            {WEEKDAYS.map((day) => (
              <div key={day} className="py-3">
                {day}
              </div>
            ))}
          </div>
          <div className="grid grid-cols-7 overflow-hidden rounded-lg border border-border bg-border/60">
            {grid.map((day, index) => {
              const dayItems = day
                ? visibleItems.filter((item) => getIsoParts(item.startAt).day === day)
                : []
              return (
                <div
                  key={`${day ?? 'blank'}-${index}`}
                  className={cn(
                    'min-h-28 bg-surface p-2',
                    day === 24 && 'ring-2 ring-inset ring-primary',
                  )}
                >
                  {day && (
                    <span
                      className={cn(
                        'text-sm font-semibold',
                        day === 24 && 'rounded-full bg-primary px-2 py-1 text-white',
                      )}
                    >
                      {day}
                    </span>
                  )}
                  <div className="mt-2 space-y-1">
                    {dayItems.slice(0, 2).map((item) => (
                      <Link
                        key={item.id}
                        to={item.href}
                        className={cn(
                          'block rounded-md px-2 py-1 text-xs font-semibold',
                          item.kind === 'CLUB'
                            ? 'bg-teal/12 text-teal'
                            : 'bg-primary/10 text-primary-strong',
                        )}
                      >
                        {getIsoParts(item.startAt).time} · {item.title}
                      </Link>
                    ))}
                  </div>
                </div>
              )
            })}
          </div>
        </Card>

        <section aria-labelledby="calendar-list-title">
          <div className="mb-3 flex items-center justify-between">
            <h2
              id="calendar-list-title"
              className="flex items-center gap-2 text-xl font-bold text-navy"
            >
              <List className="size-5 text-primary" /> Lịch trong tháng
            </h2>
            <span className="text-sm text-text-muted">{visibleItems.length} hoạt động</span>
          </div>
          <div className="space-y-3">
            {visibleItems.length === 0 && (
              <Card className="text-center text-sm text-text-muted">
                Không có hoạt động phù hợp trong tháng này.
              </Card>
            )}
            {visibleItems.map((item) => (
              <Link to={item.href} key={item.id} className="block">
                <Card interactive className="p-4">
                  <div className="flex items-start gap-3">
                    <div
                      className={cn(
                        'rounded-lg p-3',
                        item.kind === 'CLUB'
                          ? 'bg-teal/12 text-teal'
                          : 'bg-primary/10 text-primary',
                      )}
                    >
                      <CalendarDays className="size-5" />
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="mb-2 flex flex-wrap items-center gap-2">
                        <Badge variant={item.kind === 'CLUB' ? 'success' : 'primary'}>
                          {item.kind === 'CLUB' ? 'Sinh hoạt CLB' : 'Sự kiện'}
                        </Badge>
                        <Badge variant={item.status === 'CANCELLED' ? 'error' : 'success'}>
                          {STATUS_LABEL[item.status]}
                        </Badge>
                      </div>
                      <h3 className="font-bold text-navy">{item.title}</h3>
                      <p className="mt-2 flex items-center gap-2 text-xs text-text-muted">
                        <Clock3 className="size-4" />
                        {formatFullDate(item.startAt)} · {formatTimeRange(item.startAt, item.endAt)}
                      </p>
                      <p className="mt-1 flex items-center gap-2 text-xs text-text-muted">
                        <MapPin className="size-4" />
                        {item.location}
                      </p>
                    </div>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        </section>
      </div>
    </div>
  )
}
