import { useMemo, useState } from 'react'
import {
  Activity,
  ArrowRight,
  BarChart3,
  CalendarDays,
  Info,
  PartyPopper,
  Sparkles,
  Trophy,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { CenteredSpinner } from '@/components/ui/CenteredSpinner'
import { ErrorState } from '@/components/ui/ErrorState'
import { useAuth } from '@/features/auth/AuthContext'
import { CLUB_CATEGORY_LABELS } from '@/features/clubs/mock-clubs-data'
import { TOURNAMENT_KIND_LABELS } from '@/features/tournaments/tournament-types'
import { useClubActivityStats } from './club-activity-query'

function categoryLabel(category: string): string {
  return CLUB_CATEGORY_LABELS[category as keyof typeof CLUB_CATEGORY_LABELS] ?? category
}

function yearRange(year: number) {
  const now = new Date()
  const isCurrentYear = year === now.getFullYear()
  const to = isCurrentYear
    ? now.toISOString()
    : new Date(year, 11, 31, 23, 59, 59).toISOString()
  return {
    from: new Date(year, 0, 1, 0, 0, 0).toISOString(),
    to,
  }
}

export interface ClubActivityStatsPageProps {
  /** Khi nhúng làm tab trong trang Câu lạc bộ, ẩn tiêu đề H1 lớn để tránh lặp. */
  embedded?: boolean
}

export function ClubActivityStatsPage({ embedded = false }: ClubActivityStatsPageProps = {}) {
  const { user } = useAuth()
  const currentYear = new Date().getFullYear()
  const [year, setYear] = useState(currentYear)
  const range = useMemo(() => yearRange(year), [year])
  const query = useClubActivityStats(range.from, range.to)
  const data = query.data
  const canPlan = user?.roles.some((role) => role === 'HR' || role === 'ADMIN') ?? false

  if (query.isPending) return <CenteredSpinner label="Đang tổng hợp hoạt động CLB…" />
  if (query.isError)
    return (
      <ErrorState
        title="Không thể tải thống kê CLB"
        description="Vui lòng thử lại sau."
        onRetry={() => void query.refetch()}
      />
    )
  if (!data) return null

  const maxCategoryScore = Math.max(...data.categories.map((item) => item.score), 1)
  const maxMonthlySessions = Math.max(...data.monthly.map((item) => item.sessions), 1)
  const attendanceRate =
    data.totals.attendanceRecords > 0
      ? Math.round((data.totals.present / data.totals.attendanceRecords) * 1000) / 10
      : 0
  const recommendedKind = data.recommendation.kind

  return (
    <div className="flex flex-col gap-5">
      {embedded ? (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-surface px-4 py-3 shadow-card">
          <div>
            <h2 className="font-heading text-lg font-bold text-navy">
              Thống kê &amp; Xếp hạng hoạt động CLB
            </h2>
            <p className="text-xs text-text-muted">
              Kỳ dữ liệu: {new Date(range.from).toLocaleDateString('vi-VN')} —{' '}
              {new Date(range.to).toLocaleDateString('vi-VN')} · Cập nhật{' '}
              {new Date(data.generatedAt).toLocaleString('vi-VN')}
            </p>
          </div>
          <label className="flex items-center gap-2 text-sm font-semibold text-navy">
            <CalendarDays aria-hidden="true" className="size-4 text-primary" /> Năm
            <select
              aria-label="Chọn năm thống kê"
              value={year}
              onChange={(event) => setYear(Number(event.target.value))}
              className="h-10 rounded-lg border border-border bg-background px-3 text-sm"
            >
              {[currentYear, currentYear - 1].map((value) => (
                <option key={value} value={value}>
                  {value}
                </option>
              ))}
            </select>
          </label>
        </div>
      ) : (
        <>
          <header className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
            <div>
              <Badge variant="primary">
                <BarChart3 aria-hidden="true" className="mr-1 size-3.5" /> Thống kê hoạt động
              </Badge>
              <h1 className="mt-3 font-heading text-3xl font-bold text-navy">
                Thống kê hoạt động CLB
              </h1>
              <p className="mt-2 max-w-3xl text-sm text-text-muted">
                Dựa trên buổi sinh hoạt, điểm danh và thành viên CLB. Mọi nhân viên có thể xem để
                tham khảo; HR/ADMIN quyết định tổ chức Hội thao hay Trò chơi nhân gian.
              </p>
            </div>
            <label className="flex items-center gap-2 text-sm font-semibold text-navy">
              <CalendarDays aria-hidden="true" className="size-4 text-primary" /> Năm
              <select
                aria-label="Chọn năm thống kê"
                value={year}
                onChange={(event) => setYear(Number(event.target.value))}
                className="h-11 rounded-sm border border-border bg-surface px-3 text-sm"
              >
                {[currentYear, currentYear - 1].map((value) => (
                  <option key={value} value={value}>
                    {value}
                  </option>
                ))}
              </select>
            </label>
          </header>

          <p className="text-xs text-text-muted">
            Kỳ dữ liệu: {new Date(range.from).toLocaleDateString('vi-VN')} —{' '}
            {new Date(range.to).toLocaleDateString('vi-VN')} · Tạo lúc{' '}
            {new Date(data.generatedAt).toLocaleString('vi-VN')}
          </p>
        </>
      )}

      <section className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <Card>
          <Users aria-hidden="true" className="size-5 text-primary" />
          <strong className="mt-2 block text-3xl text-navy">{data.totals.clubs}</strong>
          <p className="text-sm text-text-muted">CLB đang hoạt động</p>
          <p className="mt-1 text-xs text-teal">{data.totals.memberships} lượt thành viên</p>
        </Card>
        <Card>
          <CalendarDays aria-hidden="true" className="size-5 text-teal" />
          <strong className="mt-2 block text-3xl text-navy">{data.totals.sessions}</strong>
          <p className="text-sm text-text-muted">Buổi sinh hoạt trong năm</p>
        </Card>
        <Card>
          <Activity aria-hidden="true" className="size-5 text-warning" />
          <strong className="mt-2 block text-3xl text-navy">{attendanceRate}%</strong>
          <p className="text-sm text-text-muted">Tỷ lệ có mặt</p>
          <p className="mt-1 text-xs text-text-muted">
            {data.totals.present} có mặt · {data.totals.absent} vắng
          </p>
        </Card>
        <Card>
          <Users aria-hidden="true" className="size-5 text-navy" />
          <strong className="mt-2 block text-3xl text-navy">
            {data.totals.uniqueParticipants}
          </strong>
          <p className="text-sm text-text-muted">Nhân viên tham gia</p>
          <p className="mt-1 text-xs text-text-muted">
            {data.totals.attendanceRecords} lượt điểm danh
          </p>
        </Card>
      </section>

      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 via-surface to-surface">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-3xl">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary">
                <Sparkles aria-hidden="true" className="mr-1 size-3.5" /> Gợi ý từ dữ liệu
              </Badge>
              <Badge variant="info">{TOURNAMENT_KIND_LABELS[recommendedKind]}</Badge>
              {!canPlan && (
                <Badge variant="neutral" icon={<Info className="size-3.5" />}>
                  Chỉ xem
                </Badge>
              )}
            </div>
            <h2 className="mt-3 font-heading text-xl font-bold text-navy">
              Đề xuất tổ chức: {TOURNAMENT_KIND_LABELS[recommendedKind]}
            </h2>
            <ul className="mt-2 space-y-1 text-sm text-text-muted">
              {data.recommendation.reasons.map((reason) => (
                <li key={reason}>• {reason}</li>
              ))}
            </ul>
            {!canPlan && (
              <p className="mt-3 rounded-lg bg-background px-3 py-2 text-xs text-text-muted">
                Số liệu chỉ mang tính tham khảo. HR/ADMIN sẽ quyết định và tạo kế hoạch tổ chức dựa
                trên thống kê này.
              </p>
            )}
          </div>
          {canPlan && (
            <div className="flex flex-wrap gap-2">
              <Link
                to="/tournaments/new?kind=SPORTS_FESTIVAL"
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-bold text-white hover:bg-primary-strong"
              >
                <Trophy aria-hidden="true" className="size-4" /> Tạo Hội thao
              </Link>
              <Link
                to="/tournaments/new?kind=FOLK_GAMES"
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border border-border bg-surface px-4 text-sm font-bold text-navy hover:bg-background"
              >
                <PartyPopper aria-hidden="true" className="size-4" /> Tạo Trò chơi nhân gian
              </Link>
            </div>
          )}
        </div>
      </Card>

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(320px,1fr)]">
        <Card>
          <h2 className="flex items-center gap-2 font-heading text-xl font-bold text-navy">
            <Trophy aria-hidden="true" className="size-5 text-gold" /> CLB hoạt động nổi bật
          </h2>
          <p className="mt-1 text-xs text-text-muted">
            Điểm hoạt động = 5 × buổi sinh hoạt + 2 × lượt có mặt + 3 × thành viên tham gia.
          </p>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="bg-background text-xs uppercase text-text-muted">
                <tr>
                  <th className="px-2.5 py-3 w-8">#</th>
                  <th className="px-2.5 py-3">CLB</th>
                  <th className="px-2.5 py-3 hidden sm:table-cell">Nhóm</th>
                  <th className="px-2.5 py-3 text-center">TV</th>
                  <th className="px-2.5 py-3 text-center">Buổi</th>
                  <th className="px-2.5 py-3 text-center hidden md:table-cell">Có mặt</th>
                  <th className="px-2.5 py-3 text-center">Tỷ lệ</th>
                  <th className="px-2.5 py-3 text-center font-bold">Điểm</th>
                </tr>
              </thead>
              <tbody>
                {data.topClubs.map((club, index) => (
                  <tr key={club.id} className="border-t border-border hover:bg-surface-elevated/40 transition-colors">
                    <td className="px-2.5 py-3 font-bold text-primary">{index + 1}</td>
                    <td className="px-2.5 py-3 font-semibold text-navy">
                      <Link to={`/clubs/${club.id}`} className="hover:text-primary transition-colors">
                        {club.name}
                      </Link>
                    </td>
                    <td className="px-2.5 py-3 text-xs text-text-muted hidden sm:table-cell">{categoryLabel(club.category)}</td>
                    <td className="px-2.5 py-3 text-center">{club.memberCount}</td>
                    <td className="px-2.5 py-3 text-center">{club.sessionCount}</td>
                    <td className="px-2.5 py-3 text-center hidden md:table-cell">{club.present}</td>
                    <td className="px-2.5 py-3 text-center">{club.attendanceRate}%</td>
                    <td className="px-2.5 py-3 text-center font-bold text-primary">{club.activityScore}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>

        <div className="flex flex-col gap-5">
          <Card>
            <h2 className="font-heading text-lg font-bold text-navy">Theo nhóm CLB</h2>
            <div className="mt-4 space-y-4">
              {data.categories.map((category) => (
                <div key={category.category}>
                  <div className="mb-1 flex justify-between gap-2 text-sm">
                    <span className="font-semibold text-text">
                      {categoryLabel(category.category)}
                    </span>
                    <span className="text-text-muted">
                      {category.sessionCount} buổi · {category.present} có mặt
                    </span>
                  </div>
                  <div className="h-2.5 overflow-hidden rounded-full bg-border">
                    <div
                      className="h-full rounded-full bg-teal"
                      style={{
                        width: `${Math.max(4, (category.score / maxCategoryScore) * 100)}%`,
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          </Card>

          <Card>
            <h2 className="font-heading text-lg font-bold text-navy">Xu hướng theo tháng</h2>
            <div className="mt-4 flex h-36 items-end gap-2">
              {data.monthly.map((month) => (
                <div key={month.month} className="flex flex-1 flex-col items-center gap-1">
                  <div
                    className="w-full rounded-t-sm bg-primary/80"
                    style={{
                      height: `${Math.max(4, (month.sessions / maxMonthlySessions) * 100)}%`,
                    }}
                    title={`${month.sessions} buổi · ${month.present} lượt có mặt`}
                  />
                  <span className="text-[10px] text-text-muted">{month.month.slice(5)}</span>
                </div>
              ))}
            </div>
            {data.monthly.length === 0 && (
              <p className="mt-3 text-sm text-text-muted">Chưa có buổi sinh hoạt trong năm này.</p>
            )}
          </Card>

          <Card className="bg-navy text-white">
            <h2 className="font-heading text-lg font-bold">Giải đã tổ chức</h2>
            <div className="mt-3 grid grid-cols-2 gap-3">
              <div className="rounded-lg bg-white/10 p-3">
                <p className="text-xs text-white/70">Hội thao</p>
                <strong className="text-2xl">{data.tournaments.sportsFestival}</strong>
              </div>
              <div className="rounded-lg bg-white/10 p-3">
                <p className="text-xs text-white/70">Trò chơi nhân gian</p>
                <strong className="text-2xl">{data.tournaments.folkGames}</strong>
              </div>
            </div>
            <Link
              to="/tournaments"
              className="mt-4 inline-flex items-center gap-1 text-sm font-bold text-gold"
            >
              Xem giải đấu <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
          </Card>
        </div>
      </div>
    </div>
  )
}
