import { useDeferredValue, useState } from 'react'
import { Plus, Search, Sparkles, Users } from 'lucide-react'
import { Link } from 'react-router-dom'

import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { ClubCard } from '@/features/clubs/ClubCard'
import { useClubs } from '@/features/clubs/club-query'
import { CLUB_CATEGORY_LABELS } from '@/features/clubs/mock-clubs-data'
import type { ClubCategory } from '@/features/clubs/club-types'
import { cn } from '@/lib/cn'

const CATEGORIES: Array<{ value: ClubCategory | ''; label: string }> = [
  { value: '', label: 'Tất cả' },
  ...Object.entries(CLUB_CATEGORY_LABELS).map(([value, label]) => ({
    value: value as ClubCategory,
    label,
  })),
]

export function ClubDiscoveryPage() {
  const [q, setQ] = useState('')
  const [category, setCategory] = useState<ClubCategory | ''>('')
  const [joinedOnly, setJoinedOnly] = useState(false)
  const deferredQ = useDeferredValue(q)
  const allClubsQuery = useClubs({ q: '', category: '', joinedOnly: false })
  const clubsQuery = useClubs({ q: deferredQ, category, joinedOnly })
  const myClubCount =
    allClubsQuery.data?.filter(
      (club) => club.isJoined || club.joinRequestStatus === 'PENDING',
    ).length ?? 0
  const pendingCount =
    allClubsQuery.data?.filter((club) => club.joinRequestStatus === 'PENDING').length ?? 0

  return (
    <div className="flex flex-col gap-7">
      <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
        <div>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-teal/10 px-3 py-1 text-xs font-bold text-teal">
            <Sparkles aria-hidden="true" className="size-3.5" /> Không gian gắn kết Tập đoàn Mỹ Lan
          </span>
          <h1 className="mt-3 font-heading text-3xl font-bold text-navy sm:text-4xl">
            Câu lạc bộ & Hội nhóm đam mê
          </h1>
          <p className="mt-2 max-w-2xl text-sm text-text-muted sm:text-base">
            Khám phá không gian chia sẻ sở thích, trao đổi tri thức và kết nối đồng nghiệp cùng chí
            hướng.
          </p>
        </div>
        <Link
          to="/clubs/propose"
          className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg bg-navy px-5 text-sm font-bold text-white hover:bg-navy/90"
        >
          <Plus aria-hidden="true" className="size-4" /> Đề xuất CLB mới
        </Link>
      </header>

      <div className="flex flex-wrap items-center gap-2 border-b border-border pb-3">
        <button
          type="button"
          onClick={() => setJoinedOnly(false)}
          className={cn(
            'inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-bold transition-colors',
            !joinedOnly
              ? 'bg-navy text-white shadow-sm'
              : 'bg-surface text-text-muted hover:bg-background hover:text-navy border border-border',
          )}
        >
          Khám phá tất cả CLB
          {allClubsQuery.data && (
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-xs',
                !joinedOnly ? 'bg-white/20 text-white' : 'bg-background text-text-muted',
              )}
            >
              {allClubsQuery.data.length}
            </span>
          )}
        </button>
        <button
          type="button"
          onClick={() => setJoinedOnly(true)}
          className={cn(
            'inline-flex min-h-11 items-center gap-2 rounded-lg px-4 text-sm font-bold transition-colors',
            joinedOnly
              ? 'bg-primary text-white shadow-sm'
              : 'bg-surface text-text-muted hover:bg-background hover:text-navy border border-border',
          )}
        >
          CLB tôi tham gia
          <span
            className={cn(
              'rounded-full px-2 py-0.5 text-xs',
              joinedOnly ? 'bg-white/20 text-white' : 'bg-primary/10 text-primary-strong',
            )}
          >
            {myClubCount}
          </span>
          {pendingCount > 0 && (
            <span
              className={cn(
                'rounded-full px-2 py-0.5 text-[11px]',
                joinedOnly ? 'bg-gold text-navy' : 'bg-warning/15 text-warning',
              )}
            >
              {pendingCount} chờ duyệt
            </span>
          )}
        </button>
      </div>

      <section
        aria-label="Tìm và lọc câu lạc bộ"
        className="rounded-xl border border-border bg-surface p-4 shadow-card sm:p-5"
      >
        <label className="relative block">
          <span className="sr-only">Tìm kiếm câu lạc bộ</span>
          <Search
            aria-hidden="true"
            className="absolute left-4 top-1/2 size-5 -translate-y-1/2 text-text-muted"
          />
          <input
            type="search"
            value={q}
            onChange={(event) => setQ(event.target.value)}
            placeholder="Tìm theo tên câu lạc bộ, chủ đề hoặc từ khóa…"
            className="h-12 w-full rounded-lg border border-border bg-background pl-12 pr-4 text-sm outline-none focus:border-primary"
          />
        </label>
        <div className="mt-4 flex gap-2 overflow-x-auto pb-1">
          {CATEGORIES.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={category === item.value}
              onClick={() => setCategory(item.value)}
              className={cn(
                'min-h-10 shrink-0 rounded-full px-4 text-xs font-bold',
                category === item.value
                  ? 'bg-primary text-white'
                  : 'bg-background text-text-muted hover:text-navy',
              )}
            >
              {item.label}
            </button>
          ))}
        </div>
        <label className="mt-4 inline-flex min-h-11 cursor-pointer items-center gap-2 text-sm font-semibold text-navy">
          <input
            type="checkbox"
            checked={joinedOnly}
            onChange={(event) => setJoinedOnly(event.target.checked)}
            className="size-4 accent-primary"
          />{' '}
          Chỉ hiện CLB đang tham gia
        </label>
      </section>

      <section aria-labelledby="club-list-title">
        <div className="mb-4 flex items-center justify-between gap-3">
          <div>
            <h2 id="club-list-title" className="font-heading text-2xl font-bold text-navy">
              Danh sách câu lạc bộ
            </h2>
            <p role="status" className="mt-1 text-sm text-text-muted">
              {clubsQuery.data
                ? `${clubsQuery.data.length} câu lạc bộ phù hợp`
                : 'Đang cập nhật danh sách…'}
            </p>
          </div>
        </div>
        {clubsQuery.isLoading && (
          <div
            role="status"
            aria-label="Đang tải câu lạc bộ"
            className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3"
          >
            {Array.from({ length: 6 }, (_, index) => (
              <Skeleton key={index} className="h-[390px] rounded-xl" />
            ))}
          </div>
        )}
        {clubsQuery.isError && (
          <ErrorState
            title="Không tải được câu lạc bộ"
            description="Vui lòng thử lại sau."
            onRetry={() => void clubsQuery.refetch()}
          />
        )}
        {clubsQuery.data?.length === 0 && (
          <EmptyState
            icon={<Users className="size-8" />}
            title="Không tìm thấy câu lạc bộ"
            description="Thử đổi từ khóa hoặc bộ lọc để xem thêm kết quả."
            action={
              <button
                type="button"
                className="min-h-11 rounded-lg bg-primary px-5 text-sm font-bold text-white"
                onClick={() => {
                  setQ('')
                  setCategory('')
                  setJoinedOnly(false)
                }}
              >
                Xóa bộ lọc
              </button>
            }
          />
        )}
        {clubsQuery.data && clubsQuery.data.length > 0 && (
          <div className="grid gap-5 sm:grid-cols-2 xl:grid-cols-3">
            {clubsQuery.data.map((club) => (
              <ClubCard key={club.id} club={club} />
            ))}
          </div>
        )}
      </section>

      <section className="overflow-hidden rounded-xl bg-gradient-to-r from-navy to-[#526b91] p-6 text-white shadow-card sm:p-8">
        <h2 className="font-heading text-2xl font-bold">
          Bạn có một niềm đam mê chưa có câu lạc bộ?
        </h2>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-white/80">
          Mỹ Lan khuyến khích mọi ý tưởng kết nối lành mạnh. Hãy đề xuất CLB mới và cùng xây dựng
          cộng đồng từ những sở thích thật.
        </p>
        <Link
          to="/clubs/propose"
          className="mt-5 inline-flex min-h-11 items-center justify-center rounded-lg bg-primary px-5 text-sm font-bold text-white hover:bg-primary-strong"
        >
          Đề xuất thành lập CLB mới
        </Link>
      </section>
    </div>
  )
}
