import {
  Activity,
  AlertTriangle,
  ArrowUpRight,
  CalendarCheck,
  Clock3,
  HeartPulse,
  QrCode,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { CenteredSpinner } from '@/components/ui/CenteredSpinner'
import { useAdminMetrics } from '@/features/admin/admin-insights-query'
import { useAdminMhcReport } from '@/features/admin/mhc/mhc-admin-query'
import { CLUB_CATEGORY_LABELS } from '@/features/clubs/mock-clubs-data'
import { isApiMode } from '@/lib/api-client'

const APPROVAL_TYPE_LABELS: Record<string, string> = {
  CLUB: 'Đề xuất CLB',
  BUDGET: 'Kinh phí',
  EVENT: 'Sự kiện',
}

function relativeTime(isoDate: string): string {
  const timestamp = new Date(isoDate).getTime()
  if (!Number.isFinite(timestamp)) return 'Vừa xong'
  const minutes = Math.floor((Date.now() - timestamp) / 60_000)
  if (minutes < 1) return 'Vừa xong'
  if (minutes < 60) return `${minutes} phút trước`
  const hours = Math.floor(minutes / 60)
  if (hours < 24) return `${hours} giờ trước`
  return `${Math.floor(hours / 24)} ngày trước`
}

export function AdminDashboardPage() {
  const metricsQuery = useAdminMetrics()
  const metrics = metricsQuery.data
  const mhcReport = useAdminMhcReport(new Date().getFullYear())

  const header = (
    <header className="flex flex-col justify-between gap-4 xl:flex-row xl:items-start">
      <div>
        <div className="mb-2 flex items-center gap-2 text-xs text-text-muted">
          <span className="size-2 rounded-full bg-teal" />
          {isApiMode() ? 'Dữ liệu trực tiếp từ hệ thống' : 'Dữ liệu mô phỏng · cập nhật tức thời'}
        </div>
        <h1 className="max-w-2xl text-3xl font-bold text-navy">
          Tổng quan Văn hóa &amp; Gắn kết Nhân viên
        </h1>
        <p className="mt-2 text-sm text-text-muted">
          Theo dõi sức khỏe hoạt động nội bộ, mức tham gia và các yêu cầu cần xử lý.
        </p>
      </div>
      <div className="flex flex-wrap gap-2">
        <Link
          to="/admin/events/new"
          className="rounded-lg bg-primary px-4 py-3 text-sm font-bold text-white"
        >
          + Tạo sự kiện mới
        </Link>
        <Link
          to="/admin/approvals"
          className="rounded-lg border border-border bg-surface px-4 py-3 text-sm font-bold text-navy"
        >
          Duyệt yêu cầu
        </Link>
      </div>
    </header>
  )

  if (!metricsQuery.isPending && metricsQuery.isError) {
    return (
      <div className="space-y-6">
        {header}
        <div
          role="alert"
          className="flex flex-col gap-3 rounded-xl border border-error/30 bg-error/5 p-5 text-sm text-error sm:flex-row sm:items-center sm:justify-between"
        >
          <span>Không thể tải số liệu tổng quan. Vui lòng thử lại.</span>
          <button
            type="button"
            onClick={() => {
              void metricsQuery.refetch()
            }}
            className="self-start rounded-lg border border-error/40 px-4 py-2 font-bold"
          >
            Thử lại
          </button>
        </div>
      </div>
    )
  }

  if (!metrics) {
    return (
      <div className="space-y-6">
        {header}
        <CenteredSpinner label="Đang tải số liệu tổng quan…" />
      </div>
    )
  }

  const maxTrend = Math.max(
    ...metrics.weeklyTrend.flatMap((point) => [point.registrations, point.checkins]),
    1,
  )
  const pendingApprovals = metrics.recentApprovals
    .filter((item) => item.status === 'PENDING')
    .slice(0, 3)

  return (
    <div className="space-y-6">
      {header}

      <section aria-label="Chỉ số tổng quan" className="grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        {[
          [
            Users,
            'Nhân viên hoạt động',
            metrics.employees.active.toLocaleString('vi-VN'),
            `${metrics.employees.total.toLocaleString('vi-VN')} nhân viên · ${metrics.employees.onboarded.toLocaleString('vi-VN')} đã onboarding`,
            'bg-blue-100 text-blue-700',
          ],
          [
            Activity,
            'Tỷ lệ tham gia',
            `${metrics.participationRate}%`,
            `${metrics.events.published} sự kiện đã công bố · ${metrics.events.upcoming} sắp diễn ra`,
            'bg-teal/12 text-teal',
          ],
          [
            QrCode,
            'Đăng ký → check-in',
            `${metrics.checkinRate}%`,
            `${metrics.registrations.checkedIn}/${metrics.registrations.active} lượt đăng ký đã check-in`,
            'bg-primary/10 text-primary',
          ],
          [
            CalendarCheck,
            'CLB đang hoạt động',
            `${metrics.clubs.active} CLB`,
            `${metrics.clubs.memberships.toLocaleString('vi-VN')} lượt thành viên`,
            'bg-gold/20 text-warning',
          ],
        ].map(([Icon, label, value, note, color]) => (
          <Card key={String(label)} className="p-5">
            <div className="flex items-start justify-between">
              <p className="text-xs font-bold uppercase tracking-wide text-text-muted">
                {String(label)}
              </p>
              <span className={`rounded-lg p-2 ${String(color)}`}>
                <Icon className="size-5" />
              </span>
            </div>
            <strong className="mt-4 block text-2xl text-navy">{String(value)}</strong>
            <p className="mt-2 text-xs text-text-muted">{String(note)}</p>
          </Card>
        ))}
      </section>

      <Card className="flex flex-col gap-3 border-primary/20 bg-gradient-to-r from-primary/5 via-surface to-surface p-5 sm:flex-row sm:items-center">
        <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
          <HeartPulse aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <h2 className="font-heading text-lg font-bold text-navy">Hội MHC</h2>
          <p className="mt-1 text-sm text-text-muted">
            {mhcReport.data
              ? `${mhcReport.data.summary.activeMembers} hội viên đang hoạt động · ${mhcReport.data.summary.absences} lượt vắng · ${mhcReport.data.summary.attendanceRate}% điểm danh`
              : 'Đang tải số liệu Hội MHC…'}
          </p>
        </div>
        <Link
          to="/admin/mhc"
          className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-bold text-white"
        >
          Quản lý Hội MHC <ArrowUpRight className="size-4" />
        </Link>
      </Card>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.7fr)_minmax(300px,0.8fr)]">
        <Card>
          <div className="flex flex-wrap justify-between gap-3">
            <div>
              <h2 className="text-xl font-bold text-navy">
                Xu hướng Gắn kết &amp; Điểm danh theo tuần
              </h2>
              <p className="mt-1 text-xs text-text-muted">
                Lượt đăng ký và check-in trong 8 tuần gần nhất
              </p>
            </div>
            <Badge variant="success">Mục tiêu 70%+</Badge>
          </div>
          <div
            className="mt-8 flex h-52 items-end gap-3 border-b border-border px-2"
            role="img"
            aria-label="Biểu đồ xu hướng tham gia qua tám tuần"
          >
            {metrics.weeklyTrend.map((point) => (
              <div
                key={point.label}
                className="flex h-full flex-1 flex-col justify-end gap-2"
                title={`${point.label}: ${point.registrations} đăng ký · ${point.checkins} check-in`}
              >
                <div className="flex h-full items-end justify-center gap-1">
                  <div
                    className="w-1/2 rounded-t-md bg-gradient-to-t from-primary to-primary/55"
                    style={{ height: `${Math.max((point.registrations / maxTrend) * 85, 2)}%` }}
                  />
                  <div
                    className="w-1/3 rounded-t-md bg-teal/70"
                    style={{ height: `${Math.max((point.checkins / maxTrend) * 85, 2)}%` }}
                  />
                </div>
                <span className="pb-2 text-center text-[10px] text-text-muted">{point.label}</span>
              </div>
            ))}
          </div>
          <div className="mt-4 grid gap-2 rounded-lg bg-background p-4 text-sm sm:grid-cols-3">
            <span>
              Tổng đăng ký: <strong>{metrics.registrations.total.toLocaleString('vi-VN')}</strong>
            </span>
            <span>
              Check-in: <strong className="text-teal">{metrics.registrations.checkedIn}</strong>
            </span>
            <span>
              Đã hủy: <strong>{metrics.registrations.cancelled}</strong>
            </span>
          </div>
        </Card>
        <Card>
          <div className="flex items-center justify-between">
            <h2 className="text-xl font-bold text-navy">Tỷ lệ theo khối ban</h2>
            <Activity className="size-5 text-primary" />
          </div>
          <div className="mt-6 space-y-5">
            {metrics.departments.slice(0, 5).map((department) => (
              <div key={department.name}>
                <div className="mb-2 flex justify-between text-xs">
                  <span>{department.name}</span>
                  <strong className={department.rate < 70 ? 'text-error' : 'text-teal'}>
                    {department.rate}%
                  </strong>
                </div>
                <div className="h-2 rounded-full bg-border">
                  <div
                    className={`h-full rounded-full ${department.rate < 70 ? 'bg-error' : 'bg-teal'}`}
                    style={{ width: `${department.rate}%` }}
                  />
                </div>
              </div>
            ))}
          </div>
          {metrics.departments.some((department) => department.rate < 70) && (
            <div className="mt-6 rounded-lg bg-error/8 p-3 text-xs text-error">
              <AlertTriangle className="mb-2 size-5" />
              Khối dưới 70% cần điều chỉnh khung giờ hoạt động để tăng mức tham gia.
            </div>
          )}
        </Card>
      </div>

      <div className="grid gap-5 xl:grid-cols-[minmax(0,1.35fr)_minmax(320px,0.8fr)]">
        <div className="space-y-5">
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-navy">Cảnh báo: Sự kiện tỷ lệ ghi danh thấp</h2>
              <Badge variant="error">{metrics.lowRegistrationEvents.length} cần thúc đẩy</Badge>
            </div>
            <div className="mt-5 space-y-3">
              {metrics.lowRegistrationEvents.length === 0 && (
                <p className="rounded-lg bg-teal/10 p-4 text-sm text-teal">
                  Tất cả sự kiện đang mở đều đạt tỷ lệ ghi danh tốt.
                </p>
              )}
              {metrics.lowRegistrationEvents.map((event) => (
                <div
                  key={event.id}
                  className="grid gap-3 rounded-lg bg-background p-4 md:grid-cols-[1fr_auto_auto] md:items-center"
                >
                  <div>
                    <h3 className="font-bold text-navy">{event.title}</h3>
                    <p className="mt-1 text-xs text-text-muted">
                      {event.registeredCount}/{event.capacity} chỗ · {event.location}
                    </p>
                  </div>
                  <strong className="text-error">{event.rate}%</strong>
                  <Link
                    to={`/events/${event.id}`}
                    className="flex items-center gap-1 text-sm font-bold text-navy"
                  >
                    Xem sự kiện <ArrowUpRight className="size-4" />
                  </Link>
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-navy">Top câu lạc bộ hoạt động nổi bật</h2>
              <Link to="/admin/clubs" className="text-sm font-semibold text-primary">
                Xem tất cả
              </Link>
            </div>
            <div className="mt-5 grid gap-3 sm:grid-cols-2">
              {metrics.topClubs.map((club, index) => (
                <div key={club.id} className="rounded-lg bg-background p-4">
                  <div className="flex items-start justify-between">
                    <Badge variant={index === 0 ? 'primary' : 'neutral'}>#{index + 1}</Badge>
                    <span className="text-xs text-text-muted">{club.memberCount} thành viên</span>
                  </div>
                  <h3 className="mt-3 font-bold text-navy">{club.name}</h3>
                  <p className="mt-2 text-xs text-text-muted">
                    Danh mục: {CLUB_CATEGORY_LABELS[club.category as keyof typeof CLUB_CATEGORY_LABELS] ?? club.category}
                  </p>
                </div>
              ))}
            </div>
          </Card>
        </div>

        <div className="space-y-5">
          <Card>
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-bold text-navy">Hàng đợi phê duyệt</h2>
              <Badge variant="error">{metrics.approvals.pending} chờ duyệt</Badge>
            </div>
            <div className="mt-5 space-y-3">
              {pendingApprovals.length === 0 && (
                <p className="rounded-lg bg-background p-4 text-sm text-text-muted">
                  Không có yêu cầu nào đang chờ duyệt.
                </p>
              )}
              {pendingApprovals.map((item) => (
                <div key={item.id} className="rounded-lg bg-background p-4">
                  <Badge variant="info">{APPROVAL_TYPE_LABELS[item.type] ?? item.type}</Badge>
                  <h3 className="mt-2 text-sm font-bold text-navy">{item.title}</h3>
                  <p className="mt-1 text-xs text-text-muted">{item.requester}</p>
                  <div className="mt-3 flex justify-end gap-2">
                    <Link
                      to="/admin/approvals"
                      className="rounded-lg border border-border px-3 py-2 text-xs font-bold"
                    >
                      Xem yêu cầu
                    </Link>
                    <Link
                      to="/admin/approvals"
                      className="rounded-lg bg-teal px-3 py-2 text-xs font-bold text-white"
                    >
                      Duyệt
                    </Link>
                  </div>
                </div>
              ))}
            </div>
          </Card>
          <Card>
            <h2 className="text-xl font-bold text-navy">Nhật ký quản trị</h2>
            <div className="mt-5 space-y-4">
              {metrics.activity.length === 0 && (
                <p className="text-sm text-text-muted">Chưa có hoạt động nào được ghi nhận.</p>
              )}
              {metrics.activity.map((item, index) => (
                <div key={item.id} className="flex gap-3">
                  <span
                    className={`mt-1 size-3 shrink-0 rounded-full ${
                      index === 0 ? 'bg-primary' : index === 1 ? 'bg-navy' : 'bg-teal'
                    }`}
                  />
                  <div>
                    <p className="text-sm">{item.text}</p>
                    <p className="mt-1 flex items-center gap-1 text-xs text-text-muted">
                      <Clock3 className="size-3" />
                      {relativeTime(item.at)}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
      </div>
    </div>
  )
}
