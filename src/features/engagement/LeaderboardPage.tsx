import { useMemo, useState } from 'react'
import { Award, Crown, Lock, Search, Sparkles, Target, Trophy, Users } from 'lucide-react'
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
import { RankAvatarFrame } from '@/features/engagement/RankAvatarFrame'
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
      {/* Hero Banner Bảng vàng — gọn ngang bằng Trang chủ, làm nổi bật bộ lọc kỳ */}
      <section className="relative overflow-hidden rounded-xl bg-gradient-to-br from-navy via-[#243b61] to-primary-strong px-5 py-5 text-white shadow-card sm:px-6 sm:py-6">
        <div
          aria-hidden="true"
          className="absolute -right-12 -top-16 size-52 rounded-full border-[32px] border-white/10"
        />
        <div className="relative flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wide text-gold">
              <Crown aria-hidden="true" className="size-3.5" /> Vinh danh Văn hóa Mỹ Lan
            </span>
            <h1 className="mt-2 font-heading text-2xl font-bold sm:text-3xl">
              Bảng vàng Vinh danh
            </h1>
            <p className="mt-1 text-sm text-white/85">
              Ghi nhận những cá nhân và Câu lạc bộ công khai lan tỏa năng lượng tích cực, kết nối
              đồng nghiệp và xây dựng văn hóa Tập đoàn Mỹ Lan.
            </p>
          </div>
          <div
            role="group"
            aria-label="Chọn kỳ xếp hạng"
            className="inline-flex w-fit shrink-0 items-center gap-1 rounded-full bg-navy/45 p-1 backdrop-blur-xs ring-1 ring-white/20"
          >
            {PERIOD_OPTIONS.map((opt) => (
              <button
                key={opt.value}
                type="button"
                aria-pressed={period === opt.value}
                onClick={() => setPeriod(opt.value)}
                className={cn(
                  'min-h-9 rounded-full px-4 text-xs font-bold transition-all',
                  period === opt.value
                    ? 'bg-white text-navy shadow-sm'
                    : 'text-white/80 hover:bg-white/10 hover:text-white',
                )}
              >
                {opt.label}
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Thẻ Thứ hạng của bạn — giàu thông tin cạnh tranh & tiến độ cấp độ */}
      {mySummary && (
        <section className="rounded-xl border border-primary/20 bg-surface p-4 shadow-card sm:p-5">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-center">
            <div className="flex flex-wrap items-center gap-4">
              {/* Khối Hạng + Điểm */}
              <div className="flex items-center gap-3">
                <div className="flex size-13 shrink-0 flex-col items-center justify-center rounded-xl bg-primary/10 font-heading text-primary-strong ring-1 ring-primary/20">
                  <span className="text-[10px] font-bold uppercase leading-none">Hạng</span>
                  <span className="mt-0.5 text-xl font-extrabold leading-none">
                    {myStanding?.rankPosition ? `#${myStanding.rankPosition}` : '—'}
                  </span>
                </div>
                <div>
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="font-heading text-base font-bold text-navy">{user?.fullName}</p>
                    <Badge variant="primary">
                      {mySummary.rank.emoji} Cấp {mySummary.rank.level} · {mySummary.rank.title}
                    </Badge>
                  </div>
                  <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-text-muted">
                    <span>
                      <strong className="text-primary-strong">
                        {myStanding?.points ?? mySummary.totalPoints} điểm
                      </strong>{' '}
                      kỳ này
                    </span>
                    <span>·</span>
                    <span>
                      <strong className="text-navy">{mySummary.totalPoints}đ</strong> trọn đời
                    </span>
                    <span>·</span>
                    <span>
                      <strong className="text-navy">{mySummary.unlockedBadgeCount}/8</strong> huy
                      hiệu
                    </span>
                  </div>
                </div>
              </div>

              {/* Thanh tiến độ lên cấp + Khoảng cách cạnh tranh */}
              <div className="min-w-[230px] flex-1 border-t border-border pt-3 lg:border-l lg:border-t-0 lg:pl-4 lg:pt-0">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-semibold text-navy">
                    {mySummary.rank.nextLevelPoints
                      ? `Tiến độ lên Cấp ${mySummary.rank.level + 1}`
                      : 'Cấp độ tối đa'}
                  </span>
                  <span className="font-bold text-primary-strong">
                    {mySummary.rank.progressPercent}%
                  </span>
                </div>
                <div className="mt-1.5 h-2 overflow-hidden rounded-full bg-border">
                  <div
                    className="h-full rounded-full bg-primary transition-[width]"
                    style={{ width: `${mySummary.rank.progressPercent}%` }}
                  />
                </div>
                <p className="mt-1.5 flex items-center gap-1.5 text-xs font-medium text-text">
                  <Target aria-hidden="true" className="size-3.5 shrink-0 text-primary" />
                  {myStanding?.rankPosition === 1 ? (
                    <span className="font-semibold text-amber-700">
                      Bạn đang dẫn đầu Bảng vàng kỳ này! Tiếp tục giữ phong độ nhé.
                    </span>
                  ) : myStanding?.pointsToNextRank && myStanding.nextPersonName ? (
                    <span>
                      Còn{' '}
                      <strong className="text-primary-strong">
                        {myStanding.pointsToNextRank} điểm
                      </strong>{' '}
                      để vượt <strong>{myStanding.nextPersonName}</strong> (Hạng #
                      {(myStanding.rankPosition ?? 2) - 1})
                    </span>
                  ) : (
                    <span>
                      Tham gia hoạt động công khai để ghi danh lên Bảng vàng kỳ này!
                    </span>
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
          </div>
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
          {/* Bục vinh quang bậc thang Olympic 2 - 1 - 3 tối ưu chiều cao, avatar lớn, thoáng chân bục */}
          {podiumIndividuals.length > 0 && !queryText.trim() && (
            <section
              aria-label="Bục vinh quang Top 3 cá nhân"
              className="rounded-2xl border border-border bg-gradient-to-b from-background/50 via-surface to-surface px-4 pb-0 pt-5 shadow-card sm:px-6"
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
                    ? 'h-16 bg-gradient-to-b from-amber-400 to-amber-500 text-white'
                    : isSecond
                      ? 'h-11 bg-gradient-to-b from-slate-300 to-slate-400 text-white'
                      : 'h-8 bg-gradient-to-b from-orange-300 to-orange-400 text-white'
                  const cardBorderClass = isFirst
                    ? 'border-amber-400/80 bg-gradient-to-b from-amber-50/70 via-surface to-surface shadow-[0_8px_24px_-8px_rgba(245,158,11,0.35)]'
                    : isSecond
                      ? 'border-slate-300/90 bg-surface'
                      : 'border-orange-300/80 bg-surface'
                  return (
                    <Link
                      key={item.userId}
                      to={`/profile/${item.employeeId}`}
                      className={cn('group flex w-full flex-col items-center', orderClass)}
                    >
                      <div
                        className={cn(
                          'flex w-full flex-col items-center rounded-t-2xl border border-b-0 px-4 pb-5 pt-4 text-center transition-transform duration-200 group-hover:-translate-y-1',
                          cardBorderClass,
                        )}
                      >
                        {isFirst ? (
                          <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-amber-400/20 px-3 py-0.5 text-xs font-bold text-amber-800">
                            <Crown aria-hidden="true" className="size-3.5" /> Quán quân
                          </span>
                        ) : (
                          <span className="mb-1.5 text-xs font-bold text-text-muted">
                            Hạng #{item.rankPosition}
                          </span>
                        )}
                        <div className="relative">
                          <RankAvatarFrame level={item.rank.level} size="lg">
                            <Avatar
                              src={item.avatarUrl}
                              name={item.fullName}
                              size={isFirst ? 'xl' : 'lg'}
                            />
                          </RankAvatarFrame>
                          <span className="absolute -bottom-1 -right-2 z-20 text-2xl drop-shadow-xs">
                            {medalBadge(item.rankPosition)}
                          </span>
                        </div>
                        <h2 className="mt-3 line-clamp-1 font-heading text-base font-bold text-navy group-hover:text-primary-strong">
                          {item.fullName}
                        </h2>
                        <p className="mt-0.5 text-xs font-medium text-text-muted">
                          {item.employeeId} · {item.department}
                        </p>
                        <span className="mt-2 inline-flex items-center gap-1 rounded-full bg-navy/5 px-2.5 py-0.5 text-xs font-semibold text-navy">
                          {item.rank.emoji} {item.rank.title}
                        </span>
                        <div className="mt-2.5 flex items-baseline gap-1">
                          <span className="font-heading text-2xl font-extrabold text-primary-strong">
                            {item.points}
                          </span>
                          <span className="text-xs font-bold text-text-muted">điểm</span>
                        </div>
                        <p className="mt-1 text-xs font-medium text-text">
                          {item.activityCount} hoạt động · {item.badgeCount ?? 0}/8 huy hiệu
                        </p>
                      </div>
                      <div
                        className={cn(
                          'flex w-full items-center justify-center font-heading text-2xl font-black tracking-tight shadow-inner',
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

          {/* Bảng xếp hạng chi tiết dạng bảng ngang sắc nét */}
          <section className="overflow-hidden rounded-xl border border-border bg-surface shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-5">
              <h2 className="font-heading text-base font-bold text-navy">
                Bảng xếp hạng chi tiết
              </h2>
              <span className="text-xs font-medium text-text-muted">
                Hiển thị {filteredIndividuals.length} thành viên
              </span>
            </div>
            {filteredIndividuals.length === 0 ? (
              <p className="p-8 text-center text-sm text-text-muted">
                Không có dữ liệu phù hợp trong kỳ này.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[640px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-border bg-background/60 text-[11px] font-bold uppercase tracking-wider text-text-muted">
                      <th className="w-16 px-4 py-2.5 text-center">Hạng</th>
                      <th className="px-4 py-2.5">Thành viên</th>
                      <th className="px-4 py-2.5">Danh hiệu</th>
                      <th className="px-4 py-2.5 text-right">Thành tích</th>
                      <th className="w-28 px-4 py-2.5 text-right">Điểm</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredIndividuals.map((item) => {
                      const isMe = item.userId === user?.id
                      return (
                        <tr
                          key={item.userId}
                          className={cn(
                            'transition-colors hover:bg-background/70',
                            isMe && 'bg-primary/5',
                          )}
                        >
                          <td className="px-4 py-3 text-center font-heading text-sm font-bold text-navy">
                            {medalBadge(item.rankPosition)}
                          </td>
                          <td className="px-4 py-3">
                            <Link
                              to={`/profile/${item.employeeId}`}
                              className="group flex items-center gap-3"
                            >
                              <Avatar src={item.avatarUrl} name={item.fullName} size="sm" />
                              <div className="min-w-0">
                                <div className="flex flex-wrap items-center gap-1.5">
                                  <span className="font-bold text-navy group-hover:text-primary-strong">
                                    {item.fullName}
                                  </span>
                                  {isMe && <Badge variant="primary">Bạn</Badge>}
                                </div>
                                <p className="text-xs text-text-muted">
                                  {item.employeeId} · {item.department}
                                </p>
                              </div>
                            </Link>
                          </td>
                          <td className="px-4 py-3">
                            <span className="inline-flex items-center gap-1 rounded-full bg-background px-2.5 py-1 text-xs font-semibold text-navy">
                              {item.rank.emoji} Cấp {item.rank.level} · {item.rank.title}
                            </span>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <p className="text-xs font-semibold text-navy">
                              {item.activityCount} hoạt động
                            </p>
                            <p className="text-xs text-text-muted">
                              {item.badgeCount ?? 0}/8 huy hiệu
                            </p>
                          </td>
                          <td className="px-4 py-3 text-right">
                            <p className="font-heading text-base font-extrabold text-primary-strong">
                              {item.points}đ
                            </p>
                            <p className="text-[11px] text-text-muted">
                              Tổng {item.lifetimePoints}đ
                            </p>
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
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
              className="rounded-2xl border border-border bg-gradient-to-b from-background/50 via-surface to-surface px-4 pb-0 pt-5 shadow-card sm:px-6"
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
                    ? 'h-16 bg-gradient-to-b from-teal to-[#0f766e] text-white'
                    : isSecond
                      ? 'h-11 bg-gradient-to-b from-slate-300 to-slate-400 text-white'
                      : 'h-8 bg-gradient-to-b from-orange-300 to-orange-400 text-white'
                  const cardBorderClass = isFirst
                    ? 'border-teal/60 bg-gradient-to-b from-teal/10 via-surface to-surface shadow-[0_8px_24px_-8px_rgba(20,184,166,0.3)]'
                    : isSecond
                      ? 'border-slate-300/90 bg-surface'
                      : 'border-orange-300/80 bg-surface'
                  return (
                    <Link
                      key={club.clubId}
                      to={`/clubs/${club.clubId}`}
                      className={cn('group flex w-full flex-col items-center', orderClass)}
                    >
                      <div
                        className={cn(
                          'flex w-full flex-col items-center rounded-t-2xl border border-b-0 px-4 pb-5 pt-4 text-center transition-transform duration-200 group-hover:-translate-y-1',
                          cardBorderClass,
                        )}
                      >
                        {isFirst ? (
                          <span className="mb-2 inline-flex items-center gap-1 rounded-full bg-teal/15 px-3 py-0.5 text-xs font-bold text-teal">
                            <Crown aria-hidden="true" className="size-3.5" /> CLB Dẫn đầu
                          </span>
                        ) : (
                          <span className="mb-1.5 text-xs font-bold text-text-muted">
                            Hạng #{club.rankPosition}
                          </span>
                        )}
                        <div className="relative">
                          {club.logoUrl || club.imageUrl ? (
                            <img
                              src={club.logoUrl || club.imageUrl}
                              alt=""
                              className={cn(
                                'rounded-xl object-cover shadow-xs',
                                isFirst
                                  ? 'size-18 ring-4 ring-teal/30'
                                  : 'size-16 ring-2 ring-border',
                              )}
                            />
                          ) : (
                            <span className="flex size-16 items-center justify-center rounded-xl bg-teal/10 text-teal">
                              <Users aria-hidden="true" className="size-8" />
                            </span>
                          )}
                          <span className="absolute -bottom-1 -right-2 z-20 text-2xl drop-shadow-xs">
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
                        <p className="mt-1 text-xs font-medium text-text">
                          Tổng {club.totalPoints}đ · {club.activeMembers} TV tích cực ·{' '}
                          {club.activityCount} hoạt động
                        </p>
                      </div>
                      <div
                        className={cn(
                          'flex w-full items-center justify-center font-heading text-2xl font-black tracking-tight shadow-inner',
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

          {/* Bảng xếp hạng chi tiết Top CLB công khai */}
          <section className="overflow-hidden rounded-xl border border-border bg-surface shadow-card">
            <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border px-4 py-3 sm:px-5">
              <h2 className="font-heading text-base font-bold text-navy">
                Bảng xếp hạng CLB công khai
              </h2>
              <span className="text-xs font-medium text-text-muted">
                {filteredClubs.length} câu lạc bộ
              </span>
            </div>
            {filteredClubs.length === 0 ? (
              <p className="p-8 text-center text-sm text-text-muted">
                Chưa có CLB công khai nào phát sinh điểm trong kỳ này.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[600px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-border bg-background/60 text-[11px] font-bold uppercase tracking-wider text-text-muted">
                      <th className="w-16 px-4 py-2.5 text-center">Hạng</th>
                      <th className="px-4 py-2.5">Câu lạc bộ</th>
                      <th className="px-4 py-2.5 text-right">Hoạt động</th>
                      <th className="px-4 py-2.5 text-right">Điểm TB công bằng</th>
                      <th className="w-28 px-4 py-2.5 text-right">Tổng điểm</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {filteredClubs.map((club) => (
                      <tr key={club.clubId} className="transition-colors hover:bg-background/70">
                        <td className="px-4 py-3 text-center font-heading text-sm font-bold text-navy">
                          {medalBadge(club.rankPosition)}
                        </td>
                        <td className="px-4 py-3">
                          <Link
                            to={`/clubs/${club.clubId}`}
                            className="group flex items-center gap-3"
                          >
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
                            <span className="font-bold text-navy group-hover:text-teal">
                              {club.clubName}
                            </span>
                          </Link>
                        </td>
                        <td className="px-4 py-3 text-right">
                          <p className="text-xs font-semibold text-navy">
                            {club.activeMembers} thành viên tích cực
                          </p>
                          <p className="text-xs text-text-muted">{club.activityCount} hoạt động</p>
                        </td>
                        <td className="px-4 py-3 text-right font-heading text-base font-extrabold text-teal">
                          {club.avgPointsPerMember}đ/ng
                        </td>
                        <td className="px-4 py-3 text-right font-heading text-sm font-bold text-navy">
                          {club.totalPoints}đ
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </>
      )}

      {/* Giải thích minh bạch cách tính điểm & giá trị văn hóa */}
      <section className="flex flex-col justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3.5 text-xs text-text-muted sm:flex-row sm:items-center sm:px-5">
        <div className="flex items-start gap-2.5">
          <Lock aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
          <p className="leading-relaxed">
            <strong className="text-navy">Minh bạch &amp; Công bằng:</strong> Bảng vàng ghi nhận
            các đóng góp công khai hợp lệ (không tính CLB riêng tư, không dùng cho KPI/lương
            thưởng). Top CLB xếp theo{' '}
            <strong className="text-navy">điểm TB / thành viên tích cực</strong> bên cạnh tổng điểm
            để đảm bảo công bằng giữa mọi quy mô CLB.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setPointsModalOpen(true)}
          className="shrink-0 self-start font-bold text-primary-strong hover:underline sm:self-center"
        >
          Xem quy tắc tính điểm →
        </button>
      </section>

      <GamificationPointsModal
        open={pointsModalOpen}
        onOpenChange={setPointsModalOpen}
        summary={mySummary}
        userName={user?.fullName}
      />
    </div>
  )
}
