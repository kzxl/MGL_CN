import { useMemo, useState } from 'react'
import {
  Award,
  Calendar,
  CalendarPlus,
  LayoutGrid,
  List,
  RotateCcw,
  SearchX,
  SlidersHorizontal,
  Sparkles,
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'

import { Button } from '@/components/ui/Button'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { ResponsiveSheet } from '@/components/ui/ResponsiveSheet'
import { Select } from '@/components/ui/Select'
import { Skeleton } from '@/components/ui/Skeleton'
import { useAuth } from '@/features/auth/AuthContext'
import { CategoryChips } from '@/features/events/components/CategoryChips'
import type { CategoryChipOption } from '@/features/events/components/CategoryChips'
import { CompactEventCard } from '@/features/events/components/CompactEventCard'
import { EventCard } from '@/features/events/components/EventCard'
import { EventSearchInput } from '@/features/events/components/EventSearchInput'
import { FeaturedEventCard } from '@/features/events/components/FeaturedEventCard'
import { FilterControls } from '@/features/events/components/FilterControls'
import type { EventFilters } from '@/features/events/event-service'
import {
  collectLocations,
  countActiveFilters,
  filtersFromSearchParams,
  filtersToSearchParams,
} from '@/features/events/event-filters'
import { useAllEvents, useEventList, useFeaturedEvent } from '@/features/events/event-query'
import {
  EVENT_CATEGORY_LABELS,
  EVENT_CATEGORY_ORDER,
  EVENT_SORT_OPTIONS,
} from '@/features/events/event-types'
import { isApiMode } from '@/lib/api-client'
import { cn } from '@/lib/cn'

type ViewMode = 'grid' | 'list'

/**
 * Trang Khám phá sự kiện (/events).
 * - Đồng bộ search/filter/sort vào URL search params (giá trị mặc định không ghi).
 * - Desktop: panel bộ lọc + lưới card. Mobile: nút Bộ lọc mở ResponsiveSheet + danh sách compact.
 * - Panel desktop ẩn bằng display:none dưới lg (không có trong a11y tree),
 *   sheet chỉ mount khi mở → không có control trùng lặp cho screen reader.
 */
export function EventDiscoveryPage() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const filters = useMemo(() => filtersFromSearchParams(searchParams), [searchParams])
  const canCreateEvent = user?.roles.some((role) => role === 'HR' || role === 'ADMIN') ?? false

  const listQuery = useEventList(filters)
  const allQuery = useAllEvents()
  const featuredQuery = useFeaturedEvent()

  const [sheetOpen, setSheetOpen] = useState(false)
  const [view, setView] = useState<ViewMode>('grid')

  const events = listQuery.data
  const allEvents = allQuery.data
  const locations = useMemo(() => collectLocations(allEvents ?? []), [allEvents])
  const activeCount = countActiveFilters(filters)

  /** Ghi filter mới — push để back/forward của browser hoạt động. */
  const updateFilters = (patch: Partial<EventFilters>) => {
    setSearchParams(filtersToSearchParams({ ...filters, ...patch }))
  }

  /** Search ghi replace — tránh tạo history cho từng phím gõ. */
  const updateSearch = (value: string) => {
    setSearchParams(filtersToSearchParams({ ...filters, q: value }), { replace: true })
  }

  const resetFilters = () => {
    setSearchParams(new URLSearchParams())
  }

  const featured = featuredQuery.data
  const featuredVisible = Boolean(featured && events?.some((event) => event.id === featured.id))
  const gridEvents =
    featuredVisible && featured && events
      ? events.filter((event) => event.id !== featured.id)
      : (events ?? [])

  const openCount =
    allEvents?.filter(
      (event) =>
        event.status === 'UPCOMING' &&
        (event.availability === 'AVAILABLE' || event.availability === 'ALMOST_FULL'),
    ).length ?? 0
  const totalPoints = allEvents?.reduce((sum, event) => sum + event.engagementPoints, 0) ?? 0

  const categoryOptions: CategoryChipOption[] = useMemo(() => {
    const base: CategoryChipOption = { value: '', label: 'Tất cả', count: allEvents?.length ?? 0 }
    const categories: CategoryChipOption[] = EVENT_CATEGORY_ORDER.map((category) => ({
      value: category,
      label: EVENT_CATEGORY_LABELS[category],
      count: allEvents?.filter((event) => event.category === category).length ?? 0,
    }))
    return [base, ...categories]
  }, [allEvents])

  const sortOptions = EVENT_SORT_OPTIONS.map((option) => ({
    value: option.value,
    label: option.label,
  }))

  return (
    <div className="flex flex-col gap-6 pb-8">
      {/* ===== Tiêu đề & thống kê ===== */}
      <header className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
        <div className="max-w-3xl">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-navy/10 px-3 py-1 text-xs font-semibold text-navy">
              <Sparkles aria-hidden="true" className="size-3.5" />
              Văn hóa &amp; Đời sống Mỹ Lan
            </span>
            {!isApiMode() && (
              <span className="text-xs text-text-muted">• Dữ liệu mẫu năm 2026</span>
            )}
          </div>
          <h1 className="mt-2 font-heading text-3xl font-bold leading-tight text-navy">
            Khám phá sự kiện &amp; hoạt động
          </h1>
          <p className="mt-2 max-w-2xl text-sm leading-relaxed text-text-muted md:text-base">
            Tham gia các hoạt động nội bộ, gắn kết tình đồng nghiệp và tích lũy Điểm gắn kết Mỹ Lan
            qua từng trải nghiệm.
          </p>
        </div>

        <div className="flex shrink-0 flex-col gap-2 sm:flex-row sm:items-center">
          {canCreateEvent && (
            <Link
              to="/events/new"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-xl bg-primary px-5 text-sm font-bold text-white shadow-card transition-colors hover:bg-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <CalendarPlus aria-hidden="true" className="size-4" />
              Tạo kế hoạch
            </Link>
          )}
          <div className="flex shrink-0 items-center gap-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-card md:px-5 md:py-4">
            <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-teal/12 text-teal">
              <Calendar aria-hidden="true" className="size-5" />
            </span>
            <div className="flex flex-col">
              <span className="text-sm font-bold text-navy">
                {allEvents
                  ? `${openCount} sự kiện đang mở đăng ký`
                  : allQuery.isError
                    ? 'Thống kê tạm thời không khả dụng'
                    : 'Đang tải thống kê…'}
              </span>
              <span className="text-xs text-text-muted">
                {allEvents ? `Tổng ${totalPoints} Điểm gắn kết` : '—'}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* ===== Search + bộ lọc ===== */}
      <section
        aria-label="Tìm kiếm và bộ lọc sự kiện"
        className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-4 shadow-card md:p-5"
      >
        <div className="flex flex-col gap-3 lg:flex-row lg:items-center">
          <EventSearchInput value={filters.q} onChange={updateSearch} className="lg:flex-1" />
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={() => setSheetOpen(true)}
              aria-label="Mở bộ lọc nâng cao"
              className={cn(
                'inline-flex h-12 items-center gap-2 rounded-lg border border-border bg-background px-4 text-sm font-semibold text-navy lg:hidden',
                'hover:bg-background/70 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
              )}
            >
              <SlidersHorizontal aria-hidden="true" className="size-4" />
              Bộ lọc
              {activeCount > 0 && (
                <span
                  aria-hidden="true"
                  className="flex size-5 items-center justify-center rounded-full bg-primary text-[11px] font-bold text-white"
                >
                  {activeCount}
                </span>
              )}
            </button>
            <button
              type="button"
              onClick={resetFilters}
              aria-label="Đặt lại bộ lọc"
              title="Đặt lại bộ lọc"
              className={cn(
                'hidden h-12 w-12 items-center justify-center rounded-lg border border-border bg-background text-text-muted lg:inline-flex',
                'hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
              )}
            >
              <RotateCcw aria-hidden="true" className="size-4" />
            </button>
          </div>
        </div>

        <div className="flex flex-col gap-3 border-t border-border pt-3 sm:flex-row sm:items-center sm:justify-between">
          <CategoryChips
            options={categoryOptions}
            selected={filters.category}
            onSelect={(value) => updateFilters({ category: value })}
            className="sm:flex-1"
          />
          <p className="shrink-0 text-xs font-medium text-text-muted">
            {events ? `Hiển thị ${events.length} kết quả` : 'Đang tải kết quả…'}
          </p>
        </div>

        {/* Panel bộ lọc desktop — display:none dưới lg nên không trùng a11y với sheet */}
        <div className="hidden border-t border-border pt-4 lg:block">
          <FilterControls
            filters={filters}
            onChange={updateFilters}
            locations={locations}
            showSort
          />
        </div>

        {/* Sắp xếp mobile — chỉ hiển thị dưới lg */}
        <div className="border-t border-border pt-3 lg:hidden">
          <Select
            label="Sắp xếp"
            value={filters.sort}
            onChange={(event) => updateFilters({ sort: event.target.value })}
            options={sortOptions}
          />
        </div>
      </section>

      {/* ===== Bottom sheet bộ lọc (mobile) ===== */}
      <ResponsiveSheet
        open={sheetOpen}
        onOpenChange={setSheetOpen}
        title="Bộ lọc sự kiện"
        description="Lọc theo thời gian, địa điểm, tình trạng chỗ và hình thức."
      >
        <div className="flex flex-col gap-4">
          <FilterControls
            filters={filters}
            onChange={updateFilters}
            locations={locations}
            className="grid-cols-1"
          />
          <div className="grid grid-cols-2 gap-3">
            <Button variant="secondary" onClick={resetFilters}>
              Thiết lập lại
            </Button>
            <Button onClick={() => setSheetOpen(false)}>
              {events ? `Xem ${events.length} kết quả` : 'Xem kết quả'}
            </Button>
          </div>
        </div>
      </ResponsiveSheet>

      {/* ===== Sự kiện nổi bật ===== */}
      {/* Skeleton rõ ràng trong lúc featured query tải — tránh khu vực đột ngột xuất hiện */}
      {featuredQuery.isPending && (
        <section aria-label="Sự kiện nổi bật">
          <div role="status" className="overflow-hidden rounded-xl border border-border bg-surface">
            <span className="sr-only">Đang tải sự kiện nổi bật…</span>
            <Skeleton variant="block" className="h-64 w-full sm:h-72 lg:h-80" />
          </div>
        </section>
      )}
      {/* Featured lỗi KHÔNG chặn danh sách — chỉ bỏ qua khu vực nổi bật */}
      {featuredVisible && featured && (
        <section aria-label="Sự kiện nổi bật">
          <FeaturedEventCard event={featured} />
        </section>
      )}

      {/* ===== Danh sách sự kiện ===== */}
      <section aria-labelledby="all-events-heading" className="flex flex-col gap-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <h2
              id="all-events-heading"
              className="font-heading text-xl font-semibold text-navy md:text-2xl"
            >
              Tất cả sự kiện
            </h2>
            {events && (
              <span className="rounded-full bg-border/60 px-2.5 py-0.5 text-xs font-bold text-text-muted">
                {events.length}
              </span>
            )}
          </div>
          <div
            role="group"
            aria-label="Chế độ xem"
            className="hidden items-center gap-1 rounded-lg border border-border bg-surface p-1 lg:flex"
          >
            <button
              type="button"
              aria-label="Chế độ xem lưới"
              aria-pressed={view === 'grid'}
              onClick={() => setView('grid')}
              className={cn(
                'inline-flex size-9 items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                view === 'grid' ? 'bg-primary text-white' : 'text-text-muted hover:bg-background',
              )}
            >
              <LayoutGrid aria-hidden="true" className="size-4" />
            </button>
            <button
              type="button"
              aria-label="Chế độ xem danh sách"
              aria-pressed={view === 'list'}
              onClick={() => setView('list')}
              className={cn(
                'inline-flex size-9 items-center justify-center rounded-md focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                view === 'list' ? 'bg-primary text-white' : 'text-text-muted hover:bg-background',
              )}
            >
              <List aria-hidden="true" className="size-4" />
            </button>
          </div>
        </div>

        {/* Loading — skeleton, không để màn hình trắng */}
        {listQuery.isPending && (
          <div role="status" className="flex flex-col gap-4">
            <span className="sr-only">Đang tải danh sách sự kiện…</span>
            <Skeleton variant="block" className="h-56 w-full" />
            <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 xl:grid-cols-3">
              {Array.from({ length: 6 }, (_, index) => (
                <div
                  key={index}
                  className="flex flex-col gap-3 rounded-lg border border-border bg-surface p-4"
                >
                  <Skeleton variant="block" className="h-40 w-full" />
                  <Skeleton variant="text" className="w-1/3" />
                  <Skeleton variant="text" lines={2} />
                </div>
              ))}
            </div>
          </div>
        )}

        {/* Error — có nút thử lại */}
        {listQuery.isError && !listQuery.isPending && (
          <ErrorState
            title="Không thể tải danh sách sự kiện"
            description="Đã có lỗi khi tải dữ liệu từ hệ thống nội bộ. Vui lòng thử lại."
            onRetry={() => {
              void listQuery.refetch()
            }}
          />
        )}

        {/* Empty — không có kết quả */}
        {listQuery.data && listQuery.data.length === 0 && (
          <EmptyState
            icon={<SearchX aria-hidden="true" className="size-10" />}
            title="Không tìm thấy sự kiện phù hợp"
            description="Hãy thử thay đổi từ khóa hoặc xóa bớt bộ lọc đang áp dụng."
            action={
              <Button variant="secondary" size="sm" onClick={resetFilters}>
                Đặt lại tất cả bộ lọc
              </Button>
            }
          />
        )}

        {/* Danh sách */}
        {listQuery.data && listQuery.data.length > 0 && (
          <>
            {/* Mobile: danh sách compact */}
            <div className="flex flex-col gap-3 lg:hidden">
              {gridEvents.map((event) => (
                <CompactEventCard key={event.id} event={event} />
              ))}
            </div>
            {/* Desktop: lưới hoặc danh sách */}
            <div
              className={cn(
                'hidden gap-5 lg:grid',
                view === 'grid'
                  ? 'grid-cols-1 sm:grid-cols-2 xl:grid-cols-3'
                  : 'max-w-4xl grid-cols-1 gap-4',
              )}
            >
              {gridEvents.map((event) => (
                <EventCard key={event.id} event={event} />
              ))}
            </div>
          </>
        )}
      </section>

      {/* ===== Giới thiệu Điểm gắn kết ===== */}
      <section
        aria-labelledby="engagement-heading"
        className="rounded-xl border border-border bg-surface p-5 shadow-card md:p-6"
      >
        <div className="flex items-center gap-2">
          <Award aria-hidden="true" className="size-5 text-teal" />
          <h2 id="engagement-heading" className="font-heading text-lg font-semibold text-navy">
            Điểm gắn kết Mỹ Lan
          </h2>
        </div>
        <p className="mt-2 max-w-3xl text-sm leading-relaxed text-text-muted">
          Điểm gắn kết từ các hoạt động thể thao, học tập và thiện nguyện sẽ tự động tích lũy vào hồ
          sơ cá nhân của bạn để đổi lấy thẻ quà tặng nội bộ, phúc lợi sức khỏe và bằng vinh danh
          cuối năm.
        </p>
        <div className="mt-4 flex flex-wrap gap-3">
          <span className="rounded-lg bg-teal/10 px-3 py-2 text-sm font-semibold text-teal">
            {allEvents ? `Tổng ${totalPoints} Điểm gắn kết từ sự kiện mẫu` : 'Đang tải…'}
          </span>
          <span className="rounded-lg bg-navy/10 px-3 py-2 text-sm font-semibold text-navy">
            {allEvents ? `${openCount} sự kiện đang mở đăng ký` : 'Đang tải…'}
          </span>
        </div>
      </section>
    </div>
  )
}
