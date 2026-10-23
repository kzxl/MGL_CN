import { CalendarPlus, Eye, Search } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { useAllEvents } from '@/features/events/event-query'
import { EVENT_CATEGORY_LABELS, EVENT_STATUS_LABELS } from '@/features/events/event-types'
import { formatFullDate } from '@/features/events/event-format'
import { loadEventDrafts } from './admin-storage'

export function AdminEventsPage() {
  const [query, setQuery] = useState('')
  const eventsQuery = useAllEvents()
  const q = query.trim().toLocaleLowerCase('vi')
  const drafts = loadEventDrafts()
  const allEvents = eventsQuery.data ?? []
  const events = allEvents.filter((event) => !q || event.title.toLocaleLowerCase('vi').includes(q))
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
          <strong className="text-2xl text-navy">{allEvents.length + drafts.length}</strong>
          <p className="text-sm text-text-muted">Tổng sự kiện</p>
        </Card>
        <Card className="p-4">
          <strong className="text-2xl text-teal">
            {allEvents.filter((e) => e.status === 'UPCOMING').length}
          </strong>
          <p className="text-sm text-text-muted">Sắp diễn ra</p>
        </Card>
        <Card className="p-4">
          <strong className="text-2xl text-warning">{drafts.length}</strong>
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
                      {EVENT_CATEGORY_LABELS[event.category]} · {event.organizer}
                    </p>
                  </td>
                  <td className="p-4">{formatFullDate(event.startAt)}</td>
                  <td className="p-4">
                    <strong>{event.registeredCount}</strong>/{event.capacity}
                  </td>
                  <td className="p-4">
                    <Badge
                      variant={
                        event.status === 'CANCELLED'
                          ? 'error'
                          : event.status === 'COMPLETED'
                            ? 'neutral'
                            : 'success'
                      }
                    >
                      {EVENT_STATUS_LABELS[event.status]}
                    </Badge>
                  </td>
                  <td className="p-4">
                    <Link
                      aria-label={`Xem ${event.title}`}
                      to={`/events/${event.id}`}
                      className="inline-flex gap-1 font-semibold text-navy"
                    >
                      <Eye className="size-4" />
                      Xem
                    </Link>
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
