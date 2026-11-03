import { useQuery } from '@tanstack/react-query'
import { CalendarPlus, Eye, Search } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { useAllEvents } from '@/features/events/event-query'
import {
  EVENT_CATEGORY_LABELS,
  EVENT_STATUS_LABELS,
  type EventCategory,
  type EventStatus,
} from '@/features/events/event-types'
import { formatFullDate } from '@/features/events/event-format'
import { isApiMode } from '@/lib/api-client'
import { getApiAdminEvents, type ApiAdminEvent } from './admin-api-service'
import { loadEventDrafts } from './admin-storage'

type AdminStatus = EventStatus | 'DRAFT'

interface AdminEventRow {
  id: string
  title: string
  categoryLabel: string
  organizer: string
  startAt: string
  registeredCount: number
  capacity: number
  status: AdminStatus
}

const ADMIN_STATUS_LABELS: Record<AdminStatus, string> = {
  ...EVENT_STATUS_LABELS,
  DRAFT: 'Bản nháp',
}

function statusVariant(status: AdminStatus) {
  if (status === 'DRAFT') return 'warning' as const
  if (status === 'CANCELLED') return 'error' as const
  if (status === 'COMPLETED') return 'neutral' as const
  return 'success' as const
}

function deriveStatus(startAt: string, endAt: string, status: 'DRAFT' | 'PUBLISHED'): AdminStatus {
  if (status === 'DRAFT') return 'DRAFT'
  const now = Date.now()
  if (new Date(endAt).getTime() <= now) return 'COMPLETED'
  if (new Date(startAt).getTime() <= now) return 'ONGOING'
  return 'UPCOMING'
}

function mapApiEvent(event: ApiAdminEvent): AdminEventRow {
  return {
    id: event.id,
    title: event.title,
    categoryLabel: EVENT_CATEGORY_LABELS[event.category as EventCategory] ?? event.category,
    organizer: 'Ban Văn hóa Doanh nghiệp',
    startAt: event.start_at,
    registeredCount: event.registered_count,
    capacity: event.capacity,
    status: deriveStatus(event.start_at, event.end_at, event.status),
  }
}

export function AdminEventsPage() {
  const [query, setQuery] = useState('')
  const apiMode = isApiMode()
  const eventsQuery = useAllEvents()
  const adminEventsQuery = useQuery({
    queryKey: ['admin', 'events'],
    queryFn: getApiAdminEvents,
    enabled: apiMode,
  })
  const q = query.trim().toLocaleLowerCase('vi')
  const drafts = apiMode ? [] : loadEventDrafts()
  const allEvents: AdminEventRow[] = apiMode
    ? (adminEventsQuery.data ?? []).map(mapApiEvent)
    : (eventsQuery.data ?? []).map((event) => ({
        id: event.id,
        title: event.title,
        categoryLabel: EVENT_CATEGORY_LABELS[event.category],
        organizer: event.organizer,
        startAt: event.startAt,
        registeredCount: event.registeredCount,
        capacity: event.capacity,
        status: event.status,
      }))
  const events = allEvents.filter((event) => !q || event.title.toLocaleLowerCase('vi').includes(q))
  const draftCount = apiMode
    ? allEvents.filter((event) => event.status === 'DRAFT').length
    : drafts.length
  const totalCount = apiMode ? allEvents.length : allEvents.length + drafts.length
  return (
    <div className="space-y-5">
      <header className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="text-3xl font-bold text-navy">Quản lý sự kiện</h1>
          <p className="mt-2 text-sm text-text-muted">
            Theo dõi, xuất bản và vận hành toàn bộ sự kiện nội bộ.
          </p>
        </div>
        <Link
          to="/admin/events/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-bold text-white"
        >
          <CalendarPlus className="size-5" />
          Tạo sự kiện
        </Link>
      </header>
      <section className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <strong className="text-2xl text-navy">{totalCount}</strong>
          <p className="text-sm text-text-muted">Tổng sự kiện</p>
        </Card>
        <Card className="p-4">
          <strong className="text-2xl text-teal">
            {allEvents.filter((e) => e.status === 'UPCOMING').length}
          </strong>
          <p className="text-sm text-text-muted">Sắp diễn ra</p>
        </Card>
        <Card className="p-4">
          <strong className="text-2xl text-warning">{draftCount}</strong>
          <p className="text-sm text-text-muted">Bản nháp</p>
        </Card>
      </section>
      <Card className="p-4">
        <label className="relative block max-w-md">
          <span className="sr-only">Tìm sự kiện quản trị</span>
          <Search className="absolute left-3 top-3 size-5 text-text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="Tìm theo tên sự kiện…"
            className="field-control pl-10"
          />
        </label>
      </Card>
      <Card flush className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-background text-xs uppercase text-text-muted">
              <tr>
                <th className="p-4">Sự kiện</th>
                <th className="p-4">Thời gian</th>
                <th className="p-4">Ghi danh</th>
                <th className="p-4">Trạng thái</th>
                <th className="p-4">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {drafts.map((item) => (
                <tr key={item.id} className="border-t border-border">
                  <td className="p-4">
                    <strong className="text-navy">{item.title}</strong>
                    <p className="text-xs text-text-muted">{item.category} · Bản nháp nội bộ</p>
                  </td>
                  <td className="p-4">{item.startAt || 'Chưa đặt lịch'}</td>
                  <td className="p-4">0/{item.capacity}</td>
                  <td className="p-4">
                    <Badge variant="warning">Bản nháp</Badge>
                  </td>
                  <td className="p-4">
                    <Link to="/admin/events/new" className="font-semibold text-primary">
                      Chỉnh sửa
                    </Link>
                  </td>
                </tr>
              ))}
              {events.map((event) => (
                <tr key={event.id} className="border-t border-border">
                  <td className="p-4">
                    <strong className="text-navy">{event.title}</strong>
                    <p className="text-xs text-text-muted">
                      {event.categoryLabel} · {event.organizer}
                    </p>
                  </td>
                  <td className="p-4">
                    {event.startAt ? formatFullDate(event.startAt) : 'Chưa đặt lịch'}
                  </td>
                  <td className="p-4">
                    <strong>{event.registeredCount}</strong>/{event.capacity}
                  </td>
                  <td className="p-4">
                    <Badge variant={statusVariant(event.status)}>
                      {ADMIN_STATUS_LABELS[event.status]}
                    </Badge>
                  </td>
                  <td className="p-4">
                    {event.status === 'DRAFT' ? (
                      <Link
                        to={`/admin/events/new?edit=${event.id}`}
                        className="font-semibold text-primary"
                      >
                        Chỉnh sửa
                      </Link>
                    ) : (
                      <Link
                        aria-label={`Xem ${event.title}`}
                        to={`/events/${event.id}`}
                        className="inline-flex gap-1 font-semibold text-navy"
                      >
                        <Eye className="size-4" />
                        Xem
                      </Link>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
