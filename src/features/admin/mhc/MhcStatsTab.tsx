import { useState } from 'react'
import { Activity, CalendarX2, Download, HeartPulse, ShieldCheck, Users } from 'lucide-react'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/toast-context'
import { useAuth } from '@/features/auth/AuthContext'
import { useAdminMhcAudit, useAdminMhcReport } from './mhc-admin-query'
import { downloadMhcReportCsv } from './mhc-admin-service'

const CHART_COLORS = ['#b0242c', '#0f766e', '#d09b2c', '#48698d', '#7c3aed', '#c2410c']

function Donut({
  segments,
  centerLabel,
  centerValue,
}: {
  segments: Array<{ value: number; color: string }>
  centerLabel: string
  centerValue: string | number
}) {
  const total = segments.reduce((sum, segment) => sum + segment.value, 0) || 1
  const stops = segments.map((segment, index) => {
    const before = segments.slice(0, index).reduce((sum, previous) => sum + previous.value, 0)
    const start = (before / total) * 100
    const end = ((before + segment.value) / total) * 100
    return `${segment.color} ${start}% ${end}%`
  })
  const background = stops.length > 0 ? stops.join(', ') : '#e6e2d9 0% 100%'
  return (
    <div
      className="relative mx-auto size-40 rounded-full"
      style={{ background: `conic-gradient(${background})` }}
      role="img"
      aria-label={`${centerLabel}: ${centerValue}`}
    >
      <div className="absolute inset-5 flex flex-col items-center justify-center rounded-full bg-surface">
        <span className="text-xs text-text-muted">{centerLabel}</span>
        <strong className="font-heading text-2xl text-navy">{centerValue}</strong>
      </div>
    </div>
  )
}

const ACTION_LABELS: Record<string, string> = {
  MHC_CREATE_MEMBER: 'Thêm hội viên',
  MHC_UPDATE_MEMBER: 'Cập nhật hội viên',
  MHC_CREATE_SESSION: 'Tạo buổi tập',
  MHC_UPDATE_SESSION: 'Cập nhật buổi tập',
  MHC_ATTENDANCE: 'Điểm danh',
  MHC_UPDATE_ATTENDANCE: 'Sửa điểm danh',
  MHC_IMPORT_MEMBER: 'Import hội viên',
  MHC_EXPORT: 'Xuất báo cáo',
  MHC_ASSIGN_CLUB: 'Phân CLB',
  MHC_REPORT_ABSENCE: 'Báo vắng',
  MHC_UPDATE_CLUB: 'Cập nhật CLB',
}

export function MhcStatsTab({ canViewSensitive }: { canViewSensitive: boolean }) {
  const { user } = useAuth()
  const { toast } = useToast()
  const currentYear = new Date().getFullYear()
  const [year, setYear] = useState(currentYear)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState('')
  const reportQuery = useAdminMhcReport(year)
  const auditQuery = useAdminMhcAudit()
  const report = reportQuery.data

  if (!report) {
    return (
      <Card className="p-6 text-center text-sm text-text-muted">
        {reportQuery.isError ? 'Không tải được báo cáo MHC.' : 'Đang tổng hợp báo cáo MHC…'}
      </Card>
    )
  }

  const summary = report.summary
  const totalMembers = summary.activeMembers + summary.leftThisYear
  const activePct = totalMembers ? Math.round((summary.activeMembers / totalMembers) * 100) : 0
  const absenceTotal = report.companies.reduce((sum, company) => sum + company.absences, 0) || 1
  const maxMonthly = Math.max(...report.monthly.map((month) => month.absent + month.excused), 1)

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-bold text-navy">Biểu đồ thống kê MHC</h2>
          <p className="mt-1 text-sm text-text-muted">
            Tổng hợp hội viên, lượt vắng và mức độ tham gia theo đơn vị.
          </p>
        </div>
        <div className="flex flex-wrap items-end gap-2">
          <Select
            label="Năm"
            value={String(year)}
            onChange={(event) => setYear(Number(event.target.value))}
            options={[currentYear - 2, currentYear - 1, currentYear].map((value) => ({
              value: String(value),
              label: `Năm ${value}`,
            }))}
            className="w-28"
          />
          <Button
            variant="secondary"
            size="sm"
            loading={exporting}
            onClick={() => {
              setExportError('')
              setExporting(true)
              void downloadMhcReportCsv(year, user?.roles ?? [])
                .then(() => toast('Đã xuất báo cáo MHC.', { variant: 'success' }))
                .catch(() => setExportError('Không thể xuất báo cáo lúc này.'))
                .finally(() => setExporting(false))
            }}
          >
            <Download aria-hidden="true" className="size-4" /> Xuất CSV
          </Button>
        </div>
      </div>
      {exportError && (
        <p role="alert" className="rounded-lg bg-error/5 p-3 text-sm text-error">
          {exportError}
        </p>
      )}

      <section className="grid gap-3 sm:grid-cols-2 xl:grid-cols-4">
        {(
          [
            [Users, 'Hội viên đang hoạt động', summary.activeMembers, 'bg-primary/10 text-primary'],
            [HeartPulse, 'Hội viên ra hội', summary.leftThisYear, 'bg-warning/10 text-warning'],
            [CalendarX2, 'Lượt vắng họp', summary.absences, 'bg-error/10 text-error'],
            [
              ShieldCheck,
              'Đơn vị tham gia',
              summary.participatingCompanies,
              'bg-teal/10 text-teal',
            ],
          ] as const
        ).map(([Icon, label, value, color]) => (
          <Card key={String(label)} className="p-5">
            <div className="flex items-start justify-between">
              <p className="text-xs font-bold uppercase tracking-wide text-text-muted">
                {String(label)}
              </p>
              <span className={`rounded-lg p-2 ${String(color)}`}>
                <Icon className="size-5" />
              </span>
            </div>
            <strong className="mt-3 block font-heading text-3xl text-navy">{String(value)}</strong>
          </Card>
        ))}
      </section>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card className="p-5">
          <h3 className="font-heading text-lg font-bold text-navy">Cơ cấu hội viên</h3>
          <p className="mt-1 text-xs text-text-muted">Tỷ lệ đang hoạt động và đã ra hội</p>
          <div className="mt-5 flex items-center gap-6">
            <Donut
              segments={[
                { value: summary.activeMembers, color: CHART_COLORS[0] },
                { value: summary.leftThisYear, color: CHART_COLORS[2] },
              ]}
              centerLabel="Đang hoạt động"
              centerValue={`${activePct}%`}
            />
            <ul className="space-y-2 text-sm">
              <li className="flex items-center gap-2">
                <span className="size-3 rounded-full" style={{ background: CHART_COLORS[0] }} />
                Đang hoạt động: <strong>{summary.activeMembers}</strong>
              </li>
              <li className="flex items-center gap-2">
                <span className="size-3 rounded-full" style={{ background: CHART_COLORS[2] }} />
                Đã ra hội: <strong>{summary.leftThisYear}</strong>
              </li>
              <li className="flex items-center gap-2">
                <span className="size-3 rounded-full bg-border" />
                Tổng hội viên: <strong>{summary.totalMembers}</strong>
              </li>
              <li className="flex items-center gap-2">
                <span className="size-3 rounded-full bg-teal" />
                Mới trong năm: <strong>{summary.newThisYear}</strong>
              </li>
            </ul>
          </div>
        </Card>

        <Card className="p-5">
          <h3 className="font-heading text-lg font-bold text-navy">
            Phân bổ lượt vắng theo đơn vị
          </h3>
          <p className="mt-1 text-xs text-text-muted">Tỷ lệ vắng giữa các công ty/đơn vị</p>
          <div className="mt-5 flex items-center gap-6">
            <Donut
              segments={report.companies.map((company, index) => ({
                value: company.absences,
                color: CHART_COLORS[index % CHART_COLORS.length],
              }))}
              centerLabel="Tổng vắng"
              centerValue={summary.absences}
            />
            <ul className="space-y-2 text-sm">
              {report.companies.map((company, index) => (
                <li key={company.company} className="flex items-center gap-2">
                  <span
                    className="size-3 rounded-full"
                    style={{ background: CHART_COLORS[index % CHART_COLORS.length] }}
                  />
                  {company.company}:{' '}
                  <strong>{Math.round((company.absences / absenceTotal) * 100)}%</strong>
                </li>
              ))}
            </ul>
          </div>
        </Card>
      </div>

      <Card className="p-5">
        <h3 className="font-heading text-lg font-bold text-navy">Bảng số liệu theo công ty</h3>
        <div className="mt-4 overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="bg-background text-xs uppercase text-text-muted">
              <tr>
                <th className="p-3">STT</th>
                <th className="p-3">Công ty / Đơn vị</th>
                <th className="p-3">Số lượng trong hội</th>
                <th className="p-3">Số lượng ra hội</th>
                <th className="p-3">Lượt vắng họp</th>
              </tr>
            </thead>
            <tbody>
              {report.companies.map((company, index) => (
                <tr key={company.company} className="border-t border-border">
                  <td className="p-3 text-text-muted">{index + 1}</td>
                  <td className="p-3 font-semibold text-navy">{company.company}</td>
                  <td className="p-3 text-primary">{company.active}</td>
                  <td className="p-3 text-warning">{company.left}</td>
                  <td className="p-3 text-error">{company.absences}</td>
                </tr>
              ))}
              <tr className="border-t border-border font-bold text-navy">
                <td className="p-3" />
                <td className="p-3">Tổng cộng</td>
                <td className="p-3">{summary.activeMembers}</td>
                <td className="p-3">{summary.leftThisYear}</td>
                <td className="p-3">{summary.absences}</td>
              </tr>
            </tbody>
          </table>
        </div>
      </Card>

      <div className="grid gap-4 lg:grid-cols-[minmax(0,1.4fr)_minmax(300px,0.8fr)]">
        <Card className="p-5">
          <h3 className="font-heading text-lg font-bold text-navy">Lượt vắng theo tháng</h3>
          <div className="mt-5 flex h-48 items-end gap-2 border-b border-border pb-2">
            {report.monthly.map((month) => {
              const value = month.absent + month.excused
              return (
                <div key={month.month} className="flex flex-1 flex-col items-center gap-1">
                  <div className="flex h-full w-full items-end justify-center">
                    <div
                      className="w-2/3 rounded-t bg-gradient-to-t from-error to-error/50"
                      style={{ height: `${Math.max((value / maxMonthly) * 100, 2)}%` }}
                      title={`Tháng ${month.month}: ${value} lượt vắng`}
                    />
                  </div>
                  <span className="text-[10px] text-text-muted">T{month.month}</span>
                </div>
              )
            })}
          </div>
          <p className="mt-3 flex items-center gap-2 text-xs text-text-muted">
            <Activity className="size-4 text-primary" />
            Tỷ lệ điểm danh chung: <strong className="text-teal">{summary.attendanceRate}%</strong>
          </p>
        </Card>

        <Card className="p-5">
          <h3 className="font-heading text-lg font-bold text-navy">Phân bổ theo CLB</h3>
          <ul className="mt-4 space-y-3 text-sm">
            {report.clubs.map((club, index) => (
              <li key={club.clubId} className="flex items-center gap-2">
                <span
                  className="size-3 rounded-full"
                  style={{ background: CHART_COLORS[index % CHART_COLORS.length] }}
                />
                <span className="flex-1">{club.clubName}</span>
                <strong>{club.members} hội viên</strong>
              </li>
            ))}
            {report.clubs.length === 0 && (
              <li className="text-text-muted">Chưa có hội viên được phân CLB.</li>
            )}
          </ul>
          <Badge variant="info" className="mt-4">
            {summary.participatingClubs} CLB đang có hội viên
          </Badge>
        </Card>
      </div>

      {canViewSensitive && (
        <Card className="p-5">
          <h3 className="flex items-center gap-2 font-heading text-lg font-bold text-navy">
            <ShieldCheck aria-hidden="true" className="size-5 text-teal" />
            Nhật ký truy cập dữ liệu MHC
          </h3>
          <div className="mt-4 space-y-2">
            {(auditQuery.data ?? []).slice(0, 6).map((entry) => (
              <div
                key={entry.id}
                className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-background p-3 text-sm"
              >
                <span className="font-semibold text-navy">
                  {ACTION_LABELS[entry.action] ?? entry.action}
                </span>
                <span className="text-xs text-text-muted">
                  {entry.actor_name ?? 'Quản trị viên'} ·{' '}
                  {new Date(entry.created_at).toLocaleString('vi-VN')}
                </span>
              </div>
            ))}
            {(auditQuery.data ?? []).length === 0 && (
              <p className="text-sm text-text-muted">Chưa có nhật ký.</p>
            )}
          </div>
        </Card>
      )}
    </div>
  )
}
