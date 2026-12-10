import { useMemo, useState } from 'react'
import { Award, Crown, Lock, Search, Sparkles, Trophy, Users } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { useAuth } from '@/features/auth/AuthContext'
import { GamificationPointsModal } from '@/features/engagement/GamificationPointsModal'
import {
  useGamificationLeaderboard,
  useMyGamification,
  type LeaderboardPeriod,
} from '@/features/engagement/gamification-query'
import { cn } from '@/lib/cn'

const PERIOD_OPTIONS: Array<{ value: LeaderboardPeriod; label: string }> = [
  { value: 'month', label: 'Tháng này' },
  { value: 'quarter', label: 'Quý này' },
  { value: 'all', label: 'Toàn thời gian' },
]

function medalBadge(position: number) {
  if (position === 1) return '🥇'
  if (position === 2) return '🥈'
  if (position === 3) return '🥉'
  return `#${position}`
}

export function LeaderboardPage() {
  const { user } = useAuth()
  const [period, setPeriod] = useState<LeaderboardPeriod>('month')
  const [tab, setTab] = useState<'individuals' | 'clubs'>('individuals')
  const [queryText, setQueryText] = useState('')
  const [pointsModalOpen, setPointsModalOpen] = useState(false)

  const leaderboardQuery = useGamificationLeaderboard(period, 50)
  const myGamification = useMyGamification()
  const data = leaderboardQuery.data

  const filteredIndividuals = useMemo(() => {
    const list = data?.topIndividuals ?? []
    const kw = queryText.trim().toLowerCase()
    if (!kw) return list
    return list.filter((item) =>
      `${item.fullName} ${item.employeeId} ${item.department} ${item.rank.title}`
        .toLowerCase()
        .includes(kw),
    )
  }, [data?.topIndividuals, queryText])

  const filteredClubs = useMemo(() => {
    const list = data?.topClubs ?? []
    const kw = queryText.trim().toLowerCase()
    if (!kw) return list
    return list.filter((item) =>
      `${item.clubName} ${item.category}`.toLowerCase().includes(kw),
    )
  }, [data?.topClubs, queryText])

  const podiumIndividuals = (data?.topIndividuals ?? []).slice(0, 3)
  const podiumClubs = (data?.topClubs ?? []).slice(0, 3)
  const myStanding = data?.myStanding
  const mySummary = myGamification.data

  return (
    <div className="flex flex-col gap-5">
      {/* Hero Banner Bảng vàng */}
      <section className="relative overflow-hidden rounded-xl bg-gradient-to-br from-navy via-[#243b61] to-primary-strong px-5 py-6 text-white shadow-card sm:px-7 sm:py-7">
        <div
          aria-hidden="true"
          className="absolute -right-12 -top-16 size-56 rounded-full border-[32px] border-white/10"
        />
        <div className="relative flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-wide text-gold">
              <Crown aria-hidden="true" className="size-3.5" /> Vinh danh Văn hóa Mỹ Lan
            </span>
            <h1 className="mt-3 font-heading text-2xl font-bold sm:text-3xl">
              Bảng vàng Vinh danh
            </h1>
            <p className="mt-1.5 text-sm leading-relaxed text-white/80">
              Ghi nhận những cá nhân và Câu lạc bộ công khai lan tỏa năng lượng tích cực, kết nối
              đồng nghiệp và xây dựng văn hóa Tập đoàn Mỹ Lan.
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                onClick={() => setPeriod(opt.value)}
                className={cn(
                  'min-h-10 rounded-full px-4 text-xs font-bold transition-colors',
                  period === opt.value
                    ? 'bg-white text-navy shadow-sm'
                    : 'bg-white/15 text-white hover:bg-white/25',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Thẻ Thứ hạng của bạn */}
      {mySummary && (
        <section className="flex flex-col justify-between gap-4 rounded-xl border border-primary/20 bg-surface p-4 shadow-card sm:flex-row sm:items-center sm:p-5">
          <div className="flex items-center gap-3.5">
            <div className="flex size-12 shrink-0 flex-col items-center justify-center rounded-xl bg-primary/10 font-heading text-primary-strong">
              <span className="text-[10px] font-bold uppercase">Hạng</span>
              <span className="text-lg font-extrabold leading-none">
                {myStanding?.rankPosition ? `#${myStanding.rankPosition}` : '—'}
              </span>
            </div>
            <div className="min-w-0">
              <div className="flex flex-wrap items-center gap-2">
                <p className="font-bold text-navy">{user?.fullName}</p>
                <Badge variant="primary">
                  {mySummary.rank.emoji} Cấp {mySummary.rank.level} · {mySummary.rank.title}
                </Badge>
              </div>
              <p className="mt-1 text-xs text-text-muted">
                {myStanding?.rankPosition ? (
                  <>
                    Đứng hạng <strong>#{myStanding.rankPosition}</strong> /{' '}
                    {myStanding.totalRankedUsers} thành viên có điểm kỳ này ·{' '}
                    <strong>{myStanding.points}đ</strong> trong kỳ ({mySummary.totalPoints}đ trọn
                    đời)
                    {myStanding.pointsToNextRank && myStanding.nextPersonName
                      ? ` · Còn ${myStanding.pointsToNextRank}đ để vượt ${myStanding.nextPersonName}`
                      : ''}
                  </>
                ) : (
                  <>
                    Bạn có <strong>{mySummary.totalPoints}đ</strong> tích lũy trọn đời ·{' '}
                    <strong>{mySummary.unlockedBadgeCount}/8</strong> huy hiệu. Tham gia hoạt động
                    công khai để ghi danh lên Bảng vàng kỳ này!
                  </>
                )}
              </p>
            </div>
          </div>
          <Button
            size="sm"
            variant="secondary"
            className="shrink-0"
            onClick={() => setPointsModalOpen(true)}
          >
            <Award aria-hidden="true" className="size-4" />
            Chi tiết điểm &amp; lịch sử
          </Button>
        </section>
      )}

      {/* Thanh Tab Cá nhân / CLB + Tìm kiếm */}
      <div className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
        <div className="inline-flex w-fit rounded-xl border border-border bg-surface p-1 shadow-2xs">
          <button
            type="button"
            onClick={() => setTab('individuals')}
            className={cn(
              'inline-flex min-h-10 items-center gap-2 rounded-lg px-4 text-sm font-bold transition-colors',
              tab === 'individuals'
                ? 'bg-navy text-white shadow-xs'
                : 'text-text-muted hover:text-navy',
            )}
          >
            <Trophy aria-hidden="true" className="size-4" />
            Top Cá nhân ({data?.topIndividuals.length ?? 0})
          </button>
          <button
            type="button"
            onClick={() => setTab('clubs')}
            className={cn(
              'inline-flex min-h-10 items-center gap-2 rounded-lg px-4 text-sm font-bold transition-colors',
              tab === 'clubs'
                ? 'bg-teal text-white shadow-xs'
                : 'text-text-muted hover:text-navy',
            )}
          >
            <Users aria-hidden="true" className="size-4" />
            Top CLB công khai ({data?.topClubs.length ?? 0})
          </button>
        </div>

        <label className="relative w-full sm:max-w-xs">
          <span className="sr-only">Tìm trên bảng vàng</span>
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted"
          />
          <input
            type="search"
            value={queryText}
            onChange={(e) => setQueryText(e.target.value)}
            placeholder={tab === 'individuals' ? 'Tìm tên, mã NV, phòng ban…' : 'Tìm tên CLB…'}
            className="h-10 w-full rounded-lg border border-border bg-surface pl-9 pr-3 text-sm outline-none focus:border-primary"
          />
        </label>
      </div>

      {leaderboardQuery.isLoading ? (
        <div className="space-y-3">
          <Skeleton className="h-44 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      ) : leaderboardQuery.isError ? (
        <ErrorState
          title="Không tải được Bảng vàng Vinh danh"
          description="Vui lòng thử lại sau."
          onRetry={() => void leaderboardQuery.refetch()}
        />
      ) : tab === 'individuals' ? (
        <>
          {/* Bục vinh quang bậc thang Olympic 2 - 1 - 3 (Cá nhân) */}
          {podiumIndividuals.length > 0 && !queryText.trim() && (
            <section
              aria-label="Bục vinh quang Top 3 cá nhân"
              className="rounded-2xl border border-border bg-gradient-to-b from-background/40 via-surface to-surface px-4 pb-0 pt-6 shadow-card sm:px-6"
            >
              <div className="mx-auto grid max-w-4xl grid-cols-1 items-end gap-4 md:grid-cols-3 md:gap-5">
                {podiumIndividuals.map((item) => {
                  const isFirst = item.rankPosition === 1
                  const isSecond = item.rankPosition === 2
                  const orderClass = isFirst
                    ? 'md:order-2'
                    : isSecond
                      ? 'md:order-1'
                      : 'md:order-3'
                  const pedestalClass = isFirst
                    ? 'h-24 bg-gradient-to-b from-amber-400 to-amber-500 text-white'
                    : isSecond
                      ? 'h-16 bg-gradient-to-b from-slate-300 to-slate-400 text-white'
                      : 'h-12 bg-gradient-to-b from-orange-300 to-orange-400 text-white'
                  const cardBorderClass = isFirst
                    ? 'border-amber-400/80 bg-gradient-to-b from-amber-50/80 to-surface shadow-md'
                    : isSecond
                      ? 'border-slate-300/80 bg-surface'
                      : 'border-orange-300/70 bg-surface'
                  return (
                    <Link
                      key={item.userId}
                      to={`/profile/${item.employeeId}`}
                      className={cn('group flex flex-col items-center', orderClass)}
                    >
                      <div
                        className={cn(
                          'flex w-full flex-col items-center rounded-t-2xl border border-b-0 px-4 pb-4 pt-5 text-center transition-transform duration-200 group-hover:-translate-y-1',
                          cardBorderClass,
                        )}
                      >
                        {isFirst && (
                          <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-2.5 py-0.5 text-[11px] font-bold text-amber-700">
                            <Crown aria-hidden="true" className="size-3.5" /> Quán quân
                          </span>
                        )}
                        <div className="relative mt-1">
                          <Avatar
                            src={item.avatarUrl}
                            name={item.fullName}
                            size={isFirst ? 'lg' : 'md'}
                            className={cn(
                              isFirst && 'ring-4 ring-amber-400/50',
                              isSecond && 'ring-2 ring-slate-300',
                              !isFirst && !isSecond && 'ring-2 ring-orange-300',
                            )}
                          />
                          <span className="absolute -bottom-1.5 -right-1.5 text-xl">
                            {medalBadge(item.rankPosition)}
                          </span>
                        </div>
                        <h2 className="mt-3 line-clamp-1 font-heading text-base font-bold text-navy group-hover:text-primary-strong">
                          {item.fullName}
                        </h2>
                        <p className="text-[11px] text-text-muted">
                          {item.employeeId} · {item.department}
                        </p>
                        <span className="mt-1.5 inline-flex items-center gap-1 rounded-full bg-navy/5 px-2.5 py-0.5 text-[11px] font-semibold text-navy">
                          {item.rank.emoji} {item.rank.title}
                        </span>
                        <div className="mt-2.5 flex items-baseline gap-1">
                          <span className="font-heading text-2xl font-extrabold text-primary-strong">
                            {item.points}
                          </span>
                          <span className="text-xs font-semibold text-text-muted">điểm</span>
                        </div>
                        <p className="mt-0.5 text-[11px] text-text-muted">
                          {item.activityCount} hoạt động · {item.badgeCount ?? 0}/8 huy hiệu
                        </p>
                      </div>
                      <div
                        className={cn(
                          'flex w-full items-center justify-center rounded-t-sm font-heading text-3xl font-black tracking-tight shadow-inner',
                          pedestalClass,
                        )}
                      >
                        {item.rankPosition}
                      </div>
                    </Link>
                  )
                })}
              </div>
            </section>
          )}

          {/* Bảng xếp hạng đầy đủ Top Cá nhân */}
          <section className="overflow-hidden rounded-xl border border-border bg-surface shadow-card">
            {filteredIndividuals.length === 0 ? (
              <p className="p-8 text-center text-sm text-text-muted">
                Không có dữ liệu phù hợp trong kỳ này.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {filteredIndividuals.map((item) => {
                  const isMe = item.userId === user?.id
                  return (
                    <Link
                      key={item.userId}
                      to={`/profile/${item.employeeId}`}
                      className={cn(
                        'flex flex-wrap items-center gap-3 px-4 py-3 transition-colors hover:bg-background/70 sm:flex-nowrap sm:px-5',
                        isMe && 'bg-primary/5',
                      )}
                    >
                      <span className="w-8 shrink-0 text-center font-heading text-sm font-bold text-navy">
                        {medalBadge(item.rankPosition)}
                      </span>
                      <Avatar src={item.avatarUrl} name={item.fullName} size="sm" />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="font-bold text-navy">{item.fullName}</span>
                          {isMe && <Badge variant="primary">Bạn</Badge>}
                          <span className="text-xs text-text-muted">({item.employeeId})</span>
                        </div>
                        <p className="truncate text-xs text-text-muted">
                          {item.department} · {item.rank.emoji} {item.rank.title}
                        </p>
                      </div>
                      <div className="flex items-center gap-4 text-right">
                        <div className="hidden sm:block">
                          <p className="text-xs font-semibold text-navy">
                            {item.badgeCount ?? 0}/8 huy hiệu
                          </p>
                          <p className="text-[11px] text-text-muted">
                            {item.activityCount} hoạt động
                          </p>
                        </div>
                        <div className="min-w-[70px]">
                          <p className="font-heading text-base font-extrabold text-primary-strong">
                            {item.points}đ
                          </p>
                          <p className="text-[10px] text-text-muted">
                            Tổng {item.lifetimePoints}đ
                          </p>
                        </div>
                      </div>
                    </Link>
                  )
                })}
              </div>
            )}
          </section>
        </>
      ) : (
        <>
          {/* Bục vinh quang bậc thang Olympic 2 - 1 - 3 (CLB Công khai) */}
          {podiumClubs.length > 0 && !queryText.trim() && (
            <section
              aria-label="Bục vinh quang Top 3 CLB công khai"
              className="rounded-2xl border border-border bg-gradient-to-b from-background/40 via-surface to-surface px-4 pb-0 pt-6 shadow-card sm:px-6"
            >
              <div className="mx-auto grid max-w-4xl grid-cols-1 items-end gap-4 md:grid-cols-3 md:gap-5">
                {podiumClubs.map((club) => {
                  const isFirst = club.rankPosition === 1
                  const isSecond = club.rankPosition === 2
                  const orderClass = isFirst
                    ? 'md:order-2'
                    : isSecond
                      ? 'md:order-1'
                      : 'md:order-3'
                  const pedestalClass = isFirst
                    ? 'h-24 bg-gradient-to-b from-teal to-[#0f766e] text-white'
                    : isSecond
                      ? 'h-16 bg-gradient-to-b from-slate-300 to-slate-400 text-white'
                      : 'h-12 bg-gradient-to-b from-orange-300 to-orange-400 text-white'
                  const cardBorderClass = isFirst
                    ? 'border-teal/60 bg-gradient-to-b from-teal/10 to-surface shadow-md'
                    : isSecond
                      ? 'border-slate-300/80 bg-surface'
                      : 'border-orange-300/70 bg-surface'
                  return (
                    <Link
                      key={club.clubId}
                      to={`/clubs/${club.clubId}`}
                      className={cn('group flex flex-col items-center', orderClass)}
                    >
                      <div
                        className={cn(
                          'flex w-full flex-col items-center rounded-t-2xl border border-b-0 px-4 pb-4 pt-5 text-center transition-transform duration-200 group-hover:-translate-y-1',
                          cardBorderClass,
                        )}
                      >
                        {isFirst && (
                          <span className="mb-1 inline-flex items-center gap-1 rounded-full bg-teal/15 px-2.5 py-0.5 text-[11px] font-bold text-teal">
                            <Crown aria-hidden="true" className="size-3.5" /> CLB Dẫn đầu
                          </span>
                        )}
                        <div className="relative mt-1">
                          {club.logoUrl || club.imageUrl ? (
                            <img
                              src={club.logoUrl || club.imageUrl}
                              alt=""
                              className={cn(
                                'rounded-xl object-cover shadow-xs',
                                isFirst ? 'size-16 ring-4 ring-teal/30' : 'size-14 ring-2 ring-border',
                              )}
                            />
                          ) : (
                            <span className="flex size-14 items-center justify-center rounded-xl bg-teal/10 text-teal">
                              <Users aria-hidden="true" className="size-7" />
                            </span>
                          )}
                          <span className="absolute -bottom-1.5 -right-1.5 text-xl">
                            {medalBadge(club.rankPosition)}
                          </span>
                        </div>
                        <h2 className="mt-3 line-clamp-1 font-heading text-base font-bold text-navy group-hover:text-teal">
                          {club.clubName}
                        </h2>
                        <p className="mt-1.5 inline-flex items-center gap-1 font-heading text-xl font-extrabold text-teal">
                          <Sparkles aria-hidden="true" className="size-4" />
                          {club.avgPointsPerMember}đ/ng
                        </p>
                        <p className="mt-1 text-[11px] text-text-muted">
                          Tổng {club.totalPoints}đ · {club.activeMembers} thành viên ·{' '}
                          {club.activityCount} hoạt động
                        </p>
                      </div>
                      <div
                        className={cn(
                          'flex w-full items-center justify-center rounded-t-sm font-heading text-3xl font-black tracking-tight shadow-inner',
                          pedestalClass,
                        )}
                      >
                        {club.rankPosition}
                      </div>
                    </Link>
                  )
                })}
              </div>
            </section>
          )}

          {/* Bảng xếp hạng đầy đủ Top CLB công khai */}
          <section className="overflow-hidden rounded-xl border border-border bg-surface shadow-card">
            {filteredClubs.length === 0 ? (
              <p className="p-8 text-center text-sm text-text-muted">
                Chưa có CLB công khai nào phát sinh điểm trong kỳ này.
              </p>
            ) : (
              <div className="divide-y divide-border">
                {filteredClubs.map((club) => (
                  <Link
                    key={club.clubId}
                    to={`/clubs/${club.clubId}`}
                    className="flex flex-wrap items-center gap-3 px-4 py-3.5 transition-colors hover:bg-background/70 sm:flex-nowrap sm:px-5"
                  >
                    <span className="w-8 shrink-0 text-center font-heading text-sm font-bold text-navy">
                      {medalBadge(club.rankPosition)}
                    </span>
                    {club.logoUrl || club.imageUrl ? (
                      <img
                        src={club.logoUrl || club.imageUrl}
                        alt=""
                        className="size-10 shrink-0 rounded-lg object-cover"
                      />
                    ) : (
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-lg bg-teal/10 text-teal">
                        <Users aria-hidden="true" className="size-5" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <p className="font-bold text-navy">{club.clubName}</p>
                      <p className="text-xs text-text-muted">
                        {club.activeMembers} thành viên tích cực · {club.activityCount} hoạt động
                        hợp lệ
                      </p>
                    </div>
                    <div className="flex items-center gap-5 text-right">
                      <div>
                        <p className="font-heading text-base font-extrabold text-teal">
                          {club.avgPointsPerMember}đ/ng
                        </p>
                        <p className="text-[10px] text-text-muted">Điểm TB công bằng</p>
                      </div>
                      <div className="min-w-[68px]">
                        <p className="font-heading text-sm font-bold text-navy">
                          {club.totalPoints}đ
                        </p>
                        <p className="text-[10px] text-text-muted">Tổng điểm</p>
                      </div>
                    </div>
                  </Link>
                ))}
              </div>
            )}
          </section>
        </>
      )}

      {/* Ghi chú minh bạch & công bằng */}
      <p className="flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-3 text-xs text-text-muted">
        <Lock aria-hidden="true" className="size-4 shrink-0 text-primary" />
        <span>
          <strong>Nguyên tắc công bằng:</strong> Bảng vàng chỉ ghi nhận hoạt động công khai hợp lệ
          (không tính CLB riêng tư). Top CLB được xếp theo{' '}
          <strong>điểm trung bình trên mỗi thành viên tích cực</strong> bên cạnh tổng điểm để công
          bằng giữa CLB quy mô nhỏ và lớn.
        </span>
      </p>

      <GamificationPointsModal
        open={pointsModalOpen}
        onOpenChange={setPointsModalOpen}
        summary={mySummary}
        userName={user?.fullName}
      />
    </div>
  )
}
