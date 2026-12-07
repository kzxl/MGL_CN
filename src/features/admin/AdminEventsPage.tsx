import { useQuery } from '@tanstack/react-query'
import { Calendar, CalendarPlus, ChevronLeft, ChevronRight, Eye, Plus, Search } from 'lucide-react'
import { useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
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
  category: string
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
    category: event.category,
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
  const [statusFilter, setStatusFilter] = useState<string>('ALL')
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL')
  const [dateFilter, setDateFilter] = useState<string>('ALL')
  const [sortOption, setSortOption] = useState<'DATE_ASC' | 'DATE_DESC' | 'TITLE_ASC' | 'REG_DESC'>('DATE_ASC')
  const [currentPage, setCurrentPage] = useState<number>(1)
  const pageSize = 20

  const apiMode = isApiMode()
  const eventsQuery = useAllEvents()
  const adminEventsQuery = useQuery({
    queryKey: ['admin', 'events'],
    queryFn: getApiAdminEvents,
    enabled: apiMode,
  })

  const categoryOptions = useMemo(() => {
    const seen = new Set<string>()
    const opts: Array<{ value: string; label: string }> = [{ value: 'ALL', label: 'Tất cả danh mục' }]
    for (const [val, label] of Object.entries(EVENT_CATEGORY_LABELS)) {
      if (!seen.has(label)) {
        seen.add(label)
        opts.push({ value: val, label })
      }
    }
    return opts
  }, [])

  const drafts = apiMode ? [] : loadEventDrafts()
  const allEvents: AdminEventRow[] = useMemo(() => {
    if (apiMode) {
      return (adminEventsQuery.data ?? []).map(mapApiEvent)
    }
    const mockList = (eventsQuery.data ?? []).map((event) => ({
      id: event.id,
      title: event.title,
      category: event.category,
      categoryLabel: EVENT_CATEGORY_LABELS[event.category],
      organizer: event.organizer,
      startAt: event.startAt,
      registeredCount: event.registeredCount,
      capacity: event.capacity,
      status: event.status,
    }))
    const draftList = drafts.map((d) => ({
      id: d.id,
      title: d.title,
      category: d.category,
      categoryLabel: EVENT_CATEGORY_LABELS[d.category as EventCategory] ?? d.category,
      organizer: 'Bản nháp nội bộ',
      startAt: d.startAt,
      registeredCount: 0,
      capacity: d.capacity,
      status: 'DRAFT' as AdminStatus,
    }))
    return [...draftList, ...mockList]
  }, [apiMode, adminEventsQuery.data, eventsQuery.data, drafts])

  const filteredEvents = useMemo(() => {
    const q = query.trim().toLocaleLowerCase('vi')
    const now = Date.now()
    return allEvents
      .filter((event) => {
        if (q && !event.title.toLocaleLowerCase('vi').includes(q)) return false
        if (statusFilter !== 'ALL' && event.status !== statusFilter) return false
        if (categoryFilter !== 'ALL') {
          const selectedLabel = EVENT_CATEGORY_LABELS[categoryFilter] ?? categoryFilter
          const eventLabel = EVENT_CATEGORY_LABELS[event.category] ?? event.category
          if (eventLabel !== selectedLabel && event.category !== categoryFilter) return false
        }
        if (dateFilter !== 'ALL' && event.startAt) {
          const t = new Date(event.startAt).getTime()
          if (dateFilter === 'UPCOMING' && t < now) return false
          if (dateFilter === 'PAST' && t >= now) return false
          if (dateFilter === 'THIS_MONTH') {
            const d = new Date(event.startAt)
            const cur = new Date()
            if (d.getFullYear() !== cur.getFullYear() || d.getMonth() !== cur.getMonth()) return false
          }
        }
        return true
      })
      .sort((a, b) => {
        if (sortOption === 'DATE_ASC') {
          return (a.startAt ? new Date(a.startAt).getTime() : 0) - (b.startAt ? new Date(b.startAt).getTime() : 0)
        }
        if (sortOption === 'DATE_DESC') {
          return (b.startAt ? new Date(b.startAt).getTime() : 0) - (a.startAt ? new Date(a.startAt).getTime() : 0)
        }
        if (sortOption === 'TITLE_ASC') {
          return a.title.localeCompare(b.title, 'vi')
        }
        if (sortOption === 'REG_DESC') {
          return b.registeredCount - a.registeredCount
        }
        return 0
      })
  }, [allEvents, query, statusFilter, categoryFilter, dateFilter, sortOption])

  const totalPages = Math.max(1, Math.ceil(filteredEvents.length / pageSize))
  const paginatedEvents = useMemo(() => {
    const start = (currentPage - 1) * pageSize
    return filteredEvents.slice(start, start + pageSize)
  }, [filteredEvents, currentPage, pageSize])

  const draftCount = allEvents.filter((event) => event.status === 'DRAFT').length
  const upcomingCount = allEvents.filter((event) => event.status === 'UPCOMING').length
  const totalCount = allEvents.length

  return (
    <div className="space-y-5">
      <header className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <h1 className="text-3xl font-bold text-navy">Quản lý sự kiện</h1>
          <p className="mt-2 text-sm text-text-muted">
            Theo dõi, xuất bản và vận hành toàn bộ sự kiện nội bộ Mỹ Lan.
          </p>
        </div>
        <Link
          to="/admin/events/new"
          className="inline-flex items-center justify-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-bold text-white shadow-sm hover:bg-primary-strong"
        >
          <CalendarPlus className="size-5" />
          Tạo sự kiện mới
        </Link>
      </header>

      <section className="grid gap-3 sm:grid-cols-3">
        <Card className="p-4">
          <strong className="text-2xl text-navy">{totalCount}</strong>
          <p className="text-sm text-text-muted">Tổng sự kiện</p>
        </Card>
        <Card className="p-4">
          <strong className="text-2xl text-teal">{upcomingCount}</strong>
          <p className="text-sm text-text-muted">Sắp diễn ra</p>
        </Card>
        <Card className="p-4">
          <strong className="text-2xl text-warning">{draftCount}</strong>
          <p className="text-sm text-text-muted">Bản nháp</p>
        </Card>
      </section>

      {/* Search and Filters */}
      <Card className="p-4">
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
          <label className="relative flex-1">
            <span className="sr-only">Tìm sự kiện quản trị</span>
            <Search className="absolute left-3 top-3 size-5 text-text-muted" />
            <input
              value={query}
              onChange={(e) => {
                setQuery(e.target.value)
                setCurrentPage(1)
              }}
              placeholder="Tìm theo tên sự kiện…"
              className="field-control pl-10"
            />
          </label>
          <div className="flex flex-wrap items-center gap-2">
            <Select
              aria-label="Lọc theo trạng thái"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter(e.target.value)
                setCurrentPage(1)
              }}
              options={[
                { value: 'ALL', label: 'Tất cả trạng thái' },
                { value: 'UPCOMING', label: 'Sắp diễn ra' },
                { value: 'ONGOING', label: 'Đang diễn ra' },
                { value: 'COMPLETED', label: 'Đã kết thúc' },
                { value: 'DRAFT', label: 'Bản nháp' },
              ]}
            />
            <Select
              aria-label="Lọc theo danh mục"
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value)
                setCurrentPage(1)
              }}
              options={categoryOptions}
            />
            <Select
              aria-label="Lọc theo thời gian"
              value={dateFilter}
              onChange={(e) => {
                setDateFilter(e.target.value)
                setCurrentPage(1)
              }}
              options={[
                { value: 'ALL', label: 'Tất cả thời gian' },
                { value: 'UPCOMING', label: 'Chưa diễn ra' },
                { value: 'THIS_MONTH', label: 'Trong tháng này' },
                { value: 'PAST', label: 'Đã qua' },
              ]}
            />
            <Select
              aria-label="Sắp xếp sự kiện"
              value={sortOption}
              onChange={(e) => {
                setSortOption(e.target.value as any)
                setCurrentPage(1)
              }}
              options={[
                { value: 'DATE_ASC', label: 'Thời gian: Gần nhất' },
                { value: 'DATE_DESC', label: 'Thời gian: Xa nhất' },
                { value: 'TITLE_ASC', label: 'Tên sự kiện: A → Z' },
                { value: 'REG_DESC', label: 'Nhiều người đăng ký' },
              ]}
            />
          </div>
        </div>
      </Card>

      {/* Events Table */}
      <Card flush className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[760px] text-left text-sm">
            <thead className="bg-background text-xs uppercase text-text-muted">
              <tr>
                <th className="p-4">Sự kiện</th>
                <th className="p-4">Thời gian</th>
                <th className="p-4">Ghi danh</th>
                <th className="p-4">Trạng thái</th>
                <th className="p-4 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {filteredEvents.length === 0 ? (
                <tr>
                  <td colSpan={5} className="py-12 text-center">
                    <div className="flex flex-col items-center justify-center gap-2">
                      <div className="flex size-12 items-center justify-center rounded-full bg-primary/10 text-primary">
                        <Calendar className="size-6" />
                      </div>
                      <p className="font-semibold text-navy">Chưa có sự kiện nào</p>
                      <p className="max-w-sm text-xs text-text-muted">
                        Hệ thống chưa có sự kiện nào phù hợp với bộ lọc hiện tại. Bấm nút dưới để tạo
                        sự kiện đầu tiên.
                      </p>
                      <Link
                        to="/admin/events/new"
                        className="mt-3 inline-flex items-center gap-1.5 rounded-lg bg-primary px-4 py-2 text-xs font-bold text-white shadow-sm hover:bg-primary-strong"
                      >
                        <Plus className="size-4" />
                        Tạo sự kiện mới
                      </Link>
                    </div>
                  </td>
                </tr>
              ) : (
                paginatedEvents.map((event) => (
                  <tr key={event.id} className="border-t border-border hover:bg-background/40">
                    <td className="p-4">
                      <strong className="text-navy">{event.title}</strong>
                      <p className="text-xs text-text-muted">
                        {event.categoryLabel} · {event.organizer}
                      </p>
                    </td>
                    <td className="p-4 text-xs">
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
                    <td className="p-4 text-right">
                      <div className="flex items-center justify-end gap-3">
                        <Link
                          to={`/admin/events/new?edit=${event.id}`}
                          className="font-semibold text-primary hover:underline"
                        >
                          Chỉnh sửa
                        </Link>
                        {event.status !== 'DRAFT' && (
                          <Link
                            aria-label={`Xem ${event.title}`}
                            to={`/events/${event.id}`}
                            className="inline-flex items-center gap-1 font-semibold text-navy hover:text-primary"
                          >
                            <Eye className="size-4" />
                            Xem
                          </Link>
                        )}
                      </div>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>

        {totalPages > 1 && (
          <div className="flex items-center justify-between border-t border-border px-5 py-4 text-xs text-text-muted">
            <span>
              Trang <strong>{currentPage}</strong> / <strong>{totalPages}</strong> (
              {(currentPage - 1) * pageSize + 1} –{' '}
              {Math.min(currentPage * pageSize, filteredEvents.length)} trên{' '}
              {filteredEvents.length} sự kiện)
            </span>
            <div className="flex items-center gap-2">
              <Button
                size="sm"
                variant="secondary"
                disabled={currentPage <= 1}
                onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              >
                <ChevronLeft className="size-4" />
                Trước
              </Button>
              <Button
                size="sm"
                variant="secondary"
                disabled={currentPage >= totalPages}
                onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              >
                Sau
                <ChevronRight className="size-4" />
              </Button>
            </div>
          </div>
        )}
      </Card>
    </div>
  )
}
