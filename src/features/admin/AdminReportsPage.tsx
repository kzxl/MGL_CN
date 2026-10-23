import { useState } from 'react'
import { Download, TrendingUp } from 'lucide-react'

import { Card } from '@/components/ui/Card'
import { CenteredSpinner } from '@/components/ui/CenteredSpinner'
import { categoryLabel, downloadAdminReportCsv } from '@/features/admin/admin-insights-service'
import { useAdminReport } from '@/features/admin/admin-insights-query'

export function AdminReportsPage() {
  const reportQuery = useAdminReport()
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState('')
  const report = reportQuery.data

  async function handleExport() {
    setExportError('')
    setExporting(true)
    try {
      await downloadAdminReportCsv()
    } catch {
      setExportError('Không thể xuất báo cáo lúc này. Vui lòng thử lại.')
    } finally {
      setExporting(false)
    }
  }

  const header = (
    <header className="flex flex-col justify-between gap-4 md:flex-row">
      <div>
        <h1 className="text-3xl font-bold text-navy">Báo cáo &amp; Phân tích</h1>
        <p className="mt-2 text-sm text-text-muted">
          Đo lường mức tham gia và hiệu quả hoạt động nội bộ.
        </p>
      </div>
      <button
        type="button"
        onClick={() => {
          void handleExport()
        }}
        disabled={exporting || !report}
        className="inline-flex self-start items-center gap-2 rounded-lg bg-navy px-5 py-3 text-sm font-bold text-white disabled:opacity-60"
      >
        <Download className="size-4" />
        {exporting ? 'Đang xuất…' : 'Xuất CSV'}
      </button>
    </header>
  )

  if (!report) {
    return (
      <div className="space-y-5">
        {header}
        {reportQuery.isError ? (
          <div
            role="alert"
            className="flex flex-col gap-3 rounded-xl border border-error/30 bg-error/5 p-5 text-sm text-error sm:flex-row sm:items-center sm:justify-between"
          >
            <span>Không thể tải báo cáo. Vui lòng thử lại.</span>
            <button
              type="button"
              onClick={() => {
                void reportQuery.refetch()
              }}
              className="self-start rounded-lg border border-error/40 px-4 py-2 font-bold"
            >
              Thử lại
            </button>
          </div>
        ) : (
          <CenteredSpinner label="Đang tổng hợp báo cáo…" />
        )}
      </div>
    )
  }

  return (
    <div className="space-y-5">
      {header}
      {exportError && (
        <p
          role="alert"
          className="rounded-lg border border-error/30 bg-error/5 p-3 text-sm text-error"
        >
          {exportError}
        </p>
      )}
      <p className="text-xs text-text-muted">
        Kỳ báo cáo:{' '}
        {report.range.from ? new Date(report.range.from).toLocaleDateString('vi-VN') : 'Từ đầu kỳ'}{' '}
        — {report.range.to ? new Date(report.range.to).toLocaleDateString('vi-VN') : 'hiện tại'} ·
        Tạo lúc {new Date(report.generatedAt).toLocaleString('vi-VN')}
      </p>
      <section className="grid gap-4 sm:grid-cols-3">
        <Card>
          <strong className="text-3xl text-navy">
            {report.summary.totalRegistrations.toLocaleString('vi-VN')}
          </strong>
          <p className="mt-1 text-sm text-text-muted">Tổng lượt ghi danh</p>
          <p className="mt-2 text-xs text-teal">
            {report.summary.activeRegistrations} đăng ký còn hiệu lực
          </p>
        </Card>
        <Card>
          <strong className="text-3xl text-teal">{report.summary.participationRate}%</strong>
          <p className="mt-1 text-sm text-text-muted">Tỷ lệ tham gia trung bình</p>
          <p className="mt-2 text-xs text-text-muted">
            {report.summary.averageParticipantsPerEvent} người/sự kiện
          </p>
        </Card>
        <Card>
          <strong className="text-3xl text-primary">{report.summary.checkinRate}%</strong>
          <p className="mt-1 text-sm text-text-muted">Chuyển đổi check-in</p>
          <p className="mt-2 text-xs text-text-muted">
            {report.summary.checkedIn} lượt đã check-in · {report.summary.cancelled} đã hủy
          </p>
        </Card>
      </section>
      <div className="grid gap-5 lg:grid-cols-2">
        <Card>
          <h2 className="flex items-center gap-2 text-xl font-bold text-navy">
            <TrendingUp className="text-primary" />
            Mức tham gia theo khối
          </h2>
          <div className="mt-6 space-y-5">
            {report.departments.map((department) => (
              <div key={department.name}>
                <div className="mb-2 flex justify-between text-sm">
                  <span>{department.name}</span>
                  <strong>{department.rate}%</strong>
                </div>
                <div className="h-3 rounded-full bg-border">
                  <div
                    className={`h-full rounded-full ${department.rate < 70 ? 'bg-error' : 'bg-teal'}`}
                    style={{ width: `${department.rate}%` }}
                  />
                </div>
                <p className="mt-1 text-xs text-text-muted">
                  {department.participants}/{department.total} nhân viên tham gia
                </p>
              </div>
            ))}
          </div>
        </Card>
        <Card>
          <h2 className="text-xl font-bold text-navy">Phân bổ hoạt động</h2>
          <div className="mt-6 space-y-4">
            {report.categories.map((category) => (
              <div key={category.category} className="flex items-center gap-3">
                <div className="size-3 rounded-full bg-primary" />
                <span className="flex-1 text-sm">{categoryLabel(category.category)}</span>
                <span className="text-xs text-text-muted">{category.events} sự kiện</span>
                <strong>{category.share}%</strong>
              </div>
            ))}
          </div>
          <div className="mt-8 rounded-lg bg-background p-4 text-sm text-text-muted">
            Báo cáo tổng hợp {report.summary.totalClubs} câu lạc bộ với{' '}
            {report.summary.totalMembers.toLocaleString('vi-VN')} lượt thành viên. Xuất CSV để chia
            sẻ với Ban Văn hóa Doanh nghiệp.
          </div>
        </Card>
      </div>
    </div>
  )
}
