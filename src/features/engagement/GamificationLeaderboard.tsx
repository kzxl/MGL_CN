import { useState } from 'react'
import { Crown, Sparkles, Trophy, Users } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Avatar } from '@/components/ui/Avatar'
import { Skeleton } from '@/components/ui/Skeleton'
import {
  useGamificationLeaderboard,
  type LeaderboardPeriod,
} from '@/features/engagement/gamification-query'
import { cn } from '@/lib/cn'

const PERIOD_OPTIONS: Array<{ value: LeaderboardPeriod; label: string }> = [
  { value: 'month', label: 'Tháng này' },
  { value: 'quarter', label: 'Quý này' },
  { value: 'all', label: 'Toàn thời gian' },
]

function medalFor(position: number) {
  if (position === 1) return '🥇'
  if (position === 2) return '🥈'
  if (position === 3) return '🥉'
  return `#${position}`
}

export function GamificationLeaderboard({
  compact = false,
  hideHeader = false,
}: {
  compact?: boolean
  hideHeader?: boolean
}) {
  const [period, setPeriod] = useState<LeaderboardPeriod>('month')
  const [tab, setTab] = useState<'individuals' | 'clubs'>('individuals')
  const query = useGamificationLeaderboard(period)
  const data = query.data

  const individuals = (data?.topIndividuals ?? []).slice(0, compact ? 5 : 10)
  const clubs = (data?.topClubs ?? []).slice(0, compact ? 5 : 10)

  return (
    <section className="rounded-xl border border-border bg-surface p-4 shadow-card sm:p-5">
      {!hideHeader && (
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <span className="flex size-8 items-center justify-center rounded-lg bg-amber-500/15 text-amber-600">
              <Crown aria-hidden="true" className="size-4" />
            </span>
            <div>
              <h2 className="font-heading text-base font-bold text-navy">Bảng vàng Vinh danh</h2>
              <p className="text-[11px] text-text-muted">
                Chỉ tính hoạt động công khai hợp lệ (CLB riêng tư không tính).
              </p>
            </div>
          </div>
          <Link
            to="/leaderboard"
            className="text-xs font-bold text-primary-strong hover:underline"
          >
            Xem đầy đủ →
          </Link>
        </div>
      )}

      {/* Bộ lọc kỳ + Tab Cá nhân / CLB */}
      <div className={cn('flex flex-wrap items-center justify-between gap-2', !hideHeader && 'mt-3')}>
        <div className="inline-flex rounded-lg bg-background p-0.5">
          <button
            type="button"
            onClick={() => setTab('individuals')}
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-bold transition-colors',
              tab === 'individuals' ? 'bg-navy text-white shadow-2xs' : 'text-text-muted hover:text-navy',
            )}
          >
            <Trophy aria-hidden="true" className="size-3.5" />
            Top Cá nhân
          </button>
          <button
            type="button"
            onClick={() => setTab('clubs')}
            className={cn(
              'inline-flex items-center gap-1 rounded-md px-2.5 py-1.5 text-xs font-bold transition-colors',
              tab === 'clubs' ? 'bg-teal text-white shadow-2xs' : 'text-text-muted hover:text-navy',
            )}
          >
            <Users aria-hidden="true" className="size-3.5" />
            Top CLB
          </button>
        </div>

        <div className="flex gap-1">
          {PERIOD_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              type="button"
              onClick={() => setPeriod(opt.value)}
              className={cn(
                'rounded-full px-2.5 py-1 text-[11px] font-semibold transition-colors',
                period === opt.value
                  ? 'bg-primary text-white'
                  : 'bg-background text-text-muted hover:text-navy',
              )}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {/* Danh sách xếp hạng */}
      <div className="mt-3">
        {query.isLoading ? (
          <div className="space-y-2">
            <Skeleton className="h-12 rounded-lg" />
            <Skeleton className="h-12 rounded-lg" />
            <Skeleton className="h-12 rounded-lg" />
          </div>
        ) : tab === 'individuals' ? (
          individuals.length === 0 ? (
            <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-text-muted">
              Chưa có dữ liệu điểm hợp lệ trong kỳ này.
            </p>
          ) : (
            <div className="divide-y divide-border rounded-lg border border-border">
              {individuals.map((item) => (
                <Link
                  key={item.userId}
                  to={`/profile/${item.employeeId}`}
                  className="flex items-center gap-2.5 px-3 py-2.5 transition-colors hover:bg-background/70"
                >
                  <span className="w-6 shrink-0 text-center text-sm font-bold text-navy">
                    {medalFor(item.rankPosition)}
                  </span>
                  <Avatar src={item.avatarUrl} name={item.fullName} size="sm" />
                  <div className="min-w-0 flex-1">
                    <p className="truncate text-xs font-bold text-navy">{item.fullName}</p>
                    <p className="truncate text-[11px] text-text-muted">
                      {item.rank.emoji} {item.rank.title} · {item.department}
                    </p>
                  </div>
                  <div className="shrink-0 text-right">
                    <p className="font-heading text-sm font-bold text-primary-strong">
                      {item.points}đ
                    </p>
                    <p className="text-[10px] text-text-muted">{item.activityCount} hoạt động</p>
                  </div>
                </Link>
              ))}
            </div>
          )
        ) : clubs.length === 0 ? (
          <p className="rounded-lg border border-dashed border-border p-4 text-center text-xs text-text-muted">
            Chưa có CLB công khai nào phát sinh điểm trong kỳ này.
          </p>
        ) : (
          <div className="divide-y divide-border rounded-lg border border-border">
            {clubs.map((club) => (
              <Link
                key={club.clubId}
                to={`/clubs/${club.clubId}`}
                className="flex items-center gap-2.5 px-3 py-2.5 transition-colors hover:bg-background/70"
              >
                <span className="w-6 shrink-0 text-center text-sm font-bold text-navy">
                  {medalFor(club.rankPosition)}
                </span>
                {club.logoUrl || club.imageUrl ? (
                  <img
                    src={club.logoUrl || club.imageUrl}
                    alt=""
                    className="size-8 shrink-0 rounded-lg object-cover"
                  />
                ) : (
                  <span className="flex size-8 shrink-0 items-center justify-center rounded-lg bg-teal/10 text-teal">
                    <Users aria-hidden="true" className="size-4" />
                  </span>
                )}
                <div className="min-w-0 flex-1">
                  <p className="truncate text-xs font-bold text-navy">{club.clubName}</p>
                  <p className="truncate text-[11px] text-text-muted">
                    {club.activeMembers} thành viên tích cực · {club.totalPoints}đ tổng
                  </p>
                </div>
                <div className="shrink-0 text-right">
                  <p className="inline-flex items-center gap-0.5 font-heading text-sm font-bold text-teal">
                    <Sparkles aria-hidden="true" className="size-3" />
                    {club.avgPointsPerMember}đ/ng
                  </p>
                  <p className="text-[10px] text-text-muted">TB công bằng</p>
                </div>
              </Link>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
