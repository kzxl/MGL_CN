import { useMemo, useState } from 'react'
import {
  Calendar,
  ChevronDown,
  ChevronUp,
  Download,
  PieChart,
  Search,
  TrendingUp,
} from 'lucide-react'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { CenteredSpinner } from '@/components/ui/CenteredSpinner'
import { Select } from '@/components/ui/Select'
import { categoryLabel, downloadAdminReportCsv } from '@/features/admin/admin-insights-service'
import { useAdminReport } from '@/features/admin/admin-insights-query'

const CATEGORY_COLORS: Record<string, { bg: string; fill: string; border: string }> = {
  SPORT: { bg: 'bg-emerald-500/10', fill: 'bg-emerald-500', border: 'border-emerald-500/30' },
  TECH: { bg: 'bg-blue-500/10', fill: 'bg-blue-500', border: 'border-blue-500/30' },
  LEARNING: { bg: 'bg-indigo-500/10', fill: 'bg-indigo-500', border: 'border-indigo-500/30' },
  ART: { bg: 'bg-purple-500/10', fill: 'bg-purple-500', border: 'border-purple-500/30' },
  MEDIA: { bg: 'bg-fuchsia-500/10', fill: 'bg-fuchsia-500', border: 'border-fuchsia-500/30' },
  VOLUNTEER: { bg: 'bg-amber-500/10', fill: 'bg-amber-500', border: 'border-amber-500/30' },
  LIFESTYLE: { bg: 'bg-rose-500/10', fill: 'bg-rose-500', border: 'border-rose-500/30' },
  COMMUNITY: { bg: 'bg-teal/10', fill: 'bg-teal', border: 'border-teal/30' },
}

type SortOption = 'RATE_DESC' | 'RATE_ASC' | 'NAME_ASC' | 'PARTICIPANTS_DESC'

export function AdminReportsPage() {
  const currentYear = new Date().getFullYear()
  const [periodMode, setPeriodMode] = useState<'QUARTER' | 'MONTH' | 'CUSTOM'>('QUARTER')
  const [selectedYear, setSelectedYear] = useState(currentYear)
  const [selectedQuarter, setSelectedQuarter] = useState<'ALL' | 'Q1' | 'Q2' | 'Q3' | 'Q4'>('ALL')
  const [selectedMonth, setSelectedMonth] = useState<number>(new Date().getMonth() + 1)
  const [customFrom, setCustomFrom] = useState<string>('')
  const [customTo, setCustomTo] = useState<string>('')

  const [deptSearch, setDeptSearch] = useState('')
  const [deptSort, setDeptSort] = useState<SortOption>('RATE_DESC')
  const [showAllDepts, setShowAllDepts] = useState(false)

  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState('')

  const range = useMemo(() => {
    const now = new Date()
    const isCurrentYear = selectedYear === currentYear

    if (periodMode === 'CUSTOM' && customFrom && customTo) {
      return {
        from: new Date(`${customFrom}T00:00:00`).toISOString(),
        to: new Date(`${customTo}T23:59:59`).toISOString(),
      }
    }

    if (periodMode === 'MONTH') {
      const fromDate = new Date(selectedYear, selectedMonth - 1, 1, 0, 0, 0)
      let toDate = new Date(selectedYear, selectedMonth, 0, 23, 59, 59)
      if (isCurrentYear && toDate > now) toDate = now
      return {
        from: fromDate.toISOString(),
        to: toDate.toISOString(),
      }
    }

    let fromMonth = 0
    let toMonth = 11
    let toDay = 31

    if (selectedQuarter === 'Q1') {
      fromMonth = 0
      toMonth = 2
      toDay = 31
    } else if (selectedQuarter === 'Q2') {
      fromMonth = 3
      toMonth = 5
      toDay = 30
    } else if (selectedQuarter === 'Q3') {
      fromMonth = 6
      toMonth = 8
      toDay = 30
    } else if (selectedQuarter === 'Q4') {
      fromMonth = 9
      toMonth = 11
      toDay = 31
    }

    const fromDate = new Date(selectedYear, fromMonth, 1, 0, 0, 0)
    let toDate = new Date(selectedYear, toMonth, toDay, 23, 59, 59)

    // Nếu là năm hiện tại và toDate trong tương lai, chặn tại thời điểm hiện tại
    if (isCurrentYear && toDate > now) {
      toDate = now
    }

    return {
      from: fromDate.toISOString(),
      to: toDate.toISOString(),
    }
  }, [selectedYear, selectedQuarter, selectedMonth, periodMode, customFrom, customTo, currentYear])

  const reportQuery = useAdminReport(range)
  const report = reportQuery.data

  async function handleExport() {
    setExportError('')
    setExporting(true)
    try {
      await downloadAdminReportCsv(range)
    } catch {
      setExportError('Không thể xuất báo cáo lúc này. Vui lòng thử lại.')
    } finally {
      setExporting(false)
    }
  }

  // Lọc và sắp xếp các khối / phòng ban
  const filteredDepartments = useMemo(() => {
    if (!report?.departments) return []
    const q = deptSearch.trim().toLowerCase()
    let list = report.departments.filter((d) => d.name.toLowerCase().includes(q))

    list = [...list].sort((a, b) => {
      switch (deptSort) {
        case 'RATE_DESC':
          return b.rate - a.rate || b.participants - a.participants
        case 'RATE_ASC':
          return a.rate - b.rate || a.participants - b.participants
        case 'NAME_ASC':
          return a.name.localeCompare(b.name, 'vi')
        case 'PARTICIPANTS_DESC':
          return b.participants - a.participants || b.rate - a.rate
        default:
          return 0
      }
    })

    return list
  }, [report?.departments, deptSearch, deptSort])

  const displayedDepartments = showAllDepts
    ? filteredDepartments
    : filteredDepartments.slice(0, 10)

  const header = (
    <header className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
      <div>
        <h1 className="text-3xl font-bold text-navy">Báo cáo &amp; Phân tích</h1>
        <p className="mt-2 text-sm text-text-muted">
          Đo lường mức tham gia và hiệu quả hoạt động nội bộ toàn tập đoàn.
        </p>
      </div>

      <div className="flex flex-wrap items-center gap-2">
        {/* Chọn kiểu kỳ báo cáo */}
        <Select
          value={periodMode}
          onChange={(e) => setPeriodMode(e.target.value as any)}
          options={[
            { value: 'QUARTER', label: 'Theo Quý / Năm' },
            { value: 'MONTH', label: 'Theo Tháng' },
            { value: 'CUSTOM', label: 'Khoảng ngày tùy ý' },
          ]}
          className="w-36"
        />

        {periodMode !== 'CUSTOM' && (
          <div className="flex items-center gap-1.5">
            <Calendar className="size-4 text-text-muted" />
            <Select
              value={String(selectedYear)}
              onChange={(e) => setSelectedYear(Number(e.target.value))}
              options={[
                { value: String(currentYear), label: `Năm ${currentYear}` },
                { value: String(currentYear - 1), label: `Năm ${currentYear - 1}` },
              ]}
              className="w-28"
            />
          </div>
        )}

        {periodMode === 'QUARTER' && (
          <Select
            value={selectedQuarter}
            onChange={(e) => setSelectedQuarter(e.target.value as typeof selectedQuarter)}
            options={[
              { value: 'ALL', label: 'Cả năm' },
              { value: 'Q1', label: 'Quý I (T1 - T3)' },
              { value: 'Q2', label: 'Quý II (T4 - T6)' },
              { value: 'Q3', label: 'Quý III (T7 - T9)' },
              { value: 'Q4', label: 'Quý IV (T10 - T12)' },
            ]}
            className="w-36"
          />
        )}

        {periodMode === 'MONTH' && (
          <Select
            value={String(selectedMonth)}
            onChange={(e) => setSelectedMonth(Number(e.target.value))}
            options={Array.from({ length: 12 }, (_, i) => ({
              value: String(i + 1),
              label: `Tháng ${i + 1}`,
            }))}
            className="w-32"
          />
        )}

        {periodMode === 'CUSTOM' && (
          <div className="flex items-center gap-1.5">
            <input
              type="date"
              value={customFrom}
              onChange={(e) => setCustomFrom(e.target.value)}
              className="field-control h-11 w-32 px-2 text-xs"
              placeholder="Từ ngày"
            />
            <span className="text-text-muted text-xs">→</span>
            <input
              type="date"
              value={customTo}
              onChange={(e) => setCustomTo(e.target.value)}
              className="field-control h-11 w-32 px-2 text-xs"
              placeholder="Đến ngày"
            />
          </div>
        )}

        <Button
          type="button"
          onClick={() => void handleExport()}
          disabled={exporting || !report}
          variant="secondary"
          className="flex items-center gap-2"
        >
          <Download className="size-4" />
          {exporting ? 'Đang xuất…' : 'Xuất CSV'}
        </Button>
      </div>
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
            <Button
              variant="secondary"
              onClick={() => void reportQuery.refetch()}
            >
              Thử lại
            </Button>
          </div>
        ) : (
          <CenteredSpinner label="Đang tổng hợp báo cáo…" />
        )}
      </div>
    )
  }

  const rangeFromFormatted = report.range.from
    ? new Date(report.range.from).toLocaleDateString('vi-VN')
    : new Date(range.from).toLocaleDateString('vi-VN')
  const rangeToFormatted = report.range.to
    ? new Date(report.range.to).toLocaleDateString('vi-VN')
    : new Date(range.to).toLocaleDateString('vi-VN')

  return (
    <div className="space-y-6">
      {header}

      {exportError && (
        <p
          role="alert"
          className="rounded-lg border border-error/30 bg-error/5 p-3 text-sm text-error"
        >
          {exportError}
        </p>
      )}

      {/* Thông tin kỳ báo cáo */}
      <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-surface px-4 py-2 text-xs text-text-muted border border-border">
        <span>
          <strong>Kỳ báo cáo:</strong> {rangeFromFormatted} — {rangeToFormatted}
        </span>
        <span>Cập nhật: {new Date(report.generatedAt).toLocaleString('vi-VN')}</span>
      </div>

      {/* Thẻ chỉ số tổng quan */}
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
            {report.summary.averageParticipantsPerEvent} người / sự kiện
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

      {/* Grid: Mức tham gia theo khối & Phân bổ hoạt động */}
      <div className="grid gap-6 lg:grid-cols-2">
        {/* Cột 1: Mức tham gia theo khối (Có Search + Sort + Thu gọn) */}
        <Card className="flex flex-col">
          <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between border-b border-border pb-4">
            <h2 className="flex items-center gap-2 text-xl font-bold text-navy">
              <TrendingUp className="text-primary size-5" />
              Mức tham gia theo khối ({filteredDepartments.length})
            </h2>
            <div className="flex items-center gap-2">
              <Select
                value={deptSort}
                onChange={(e) => setDeptSort(e.target.value as SortOption)}
                options={[
                  { value: 'RATE_DESC', label: 'Tỷ lệ: Cao → Thấp' },
                  { value: 'RATE_ASC', label: 'Tỷ lệ: Thấp → Cao' },
                  { value: 'PARTICIPANTS_DESC', label: 'Nhiều người tham gia nhất' },
                  { value: 'NAME_ASC', label: 'Tên khối: A → Z' },
                ]}
                className="w-48 text-xs"
              />
            </div>
          </div>

          {/* Ô tìm kiếm khối */}
          <div className="mt-4 relative">
            <Search className="absolute left-3 top-2.5 size-4 text-text-muted" />
            <input
              type="text"
              placeholder="Tìm kiếm khối / phòng ban…"
              value={deptSearch}
              onChange={(e) => setDeptSearch(e.target.value)}
              className="w-full rounded-lg border border-border bg-background py-2 pl-9 pr-3 text-sm focus:border-primary focus:outline-none"
            />
          </div>

          {/* Danh sách các khối */}
          <div className="mt-5 space-y-4 max-h-[520px] overflow-y-auto pr-1">
            {displayedDepartments.length === 0 ? (
              <p className="py-8 text-center text-sm text-text-muted">
                Không tìm thấy phòng ban nào khớp từ khóa.
              </p>
            ) : (
              displayedDepartments.map((department) => (
                <div key={department.name} className="rounded-lg border border-border/40 p-3 bg-surface hover:bg-surface-elevated/50 transition-colors">
                  <div className="mb-1.5 flex justify-between text-sm">
                    <span className="font-semibold text-text truncate max-w-[280px]" title={department.name}>
                      {department.name}
                    </span>
                    <strong className={department.rate < 50 ? 'text-error' : department.rate < 70 ? 'text-warning' : 'text-teal'}>
                      {department.rate}%
                    </strong>
                  </div>
                  <div className="h-2.5 rounded-full bg-border/60 overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all duration-300 ${
                        department.rate < 50
                          ? 'bg-error'
                          : department.rate < 70
                            ? 'bg-warning'
                            : 'bg-teal'
                      }`}
                      style={{ width: `${Math.max(2, Math.min(100, department.rate))}%` }}
                    />
                  </div>
                  <p className="mt-1.5 text-xs text-text-muted flex justify-between">
                    <span>{department.participants}/{department.total} nhân viên tham gia</span>
                    <span>Quy mô: {department.total}</span>
                  </p>
                </div>
              ))
            )}
          </div>

          {/* Nút Xem tất cả / Thu gọn */}
          {filteredDepartments.length > 10 && (
            <div className="mt-4 pt-3 border-t border-border flex justify-center">
              <Button
                variant="secondary"
                size="sm"
                onClick={() => setShowAllDepts(!showAllDepts)}
                className="flex items-center gap-1.5"
              >
                {showAllDepts ? (
                  <>
                    <ChevronUp className="size-4" />
                    Thu gọn về Top 10
                  </>
                ) : (
                  <>
                    <ChevronDown className="size-4" />
                    Xem tất cả ({filteredDepartments.length} khối)
                  </>
                )}
              </Button>
            </div>
          )}
        </Card>

        {/* Cột 2: Phân bổ hoạt động (Biểu đồ Stacked Bar + Card trực quan) */}
        <Card className="flex flex-col">
          <div className="border-b border-border pb-4">
            <h2 className="flex items-center gap-2 text-xl font-bold text-navy">
              <PieChart className="text-primary size-5" />
              Phân bổ hoạt động &amp; Lĩnh vực
            </h2>
            <p className="mt-1 text-xs text-text-muted">
              Tỷ lệ cơ cấu sự kiện và hoạt động văn hóa theo từng lĩnh vực.
            </p>
          </div>

          {/* Thanh Stacked Progress Bar trực quan */}
          <div className="mt-5">
            <div className="h-6 w-full rounded-lg overflow-hidden flex bg-border/40">
              {report.categories.map((cat) => {
                const colors = CATEGORY_COLORS[cat.category] || { fill: 'bg-primary' }
                return (
                  <div
                    key={cat.category}
                    className={`h-full ${colors.fill} transition-all duration-300 relative group`}
                    style={{ width: `${Math.max(cat.share, 2)}%` }}
                    title={`${categoryLabel(cat.category)}: ${cat.share}% (${cat.events} sự kiện)`}
                  />
                )
              })}
            </div>
          </div>

          {/* Danh sách từng lĩnh vực kèm thanh tiến trình */}
          <div className="mt-6 space-y-4 flex-1">
            {report.categories.map((category) => {
              const colors = CATEGORY_COLORS[category.category] || {
                bg: 'bg-primary/10',
                fill: 'bg-primary',
                border: 'border-primary/20',
              }
              return (
                <div
                  key={category.category}
                  className={`rounded-lg border p-3.5 transition-all ${colors.border} ${colors.bg}`}
                >
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <div className={`size-3 rounded-full ${colors.fill}`} />
                      <span className="font-semibold text-sm text-navy">
                        {categoryLabel(category.category)}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <Badge variant="neutral">{category.events} sự kiện</Badge>
                      <strong className="text-sm font-bold text-navy min-w-10 text-right">
                        {category.share}%
                      </strong>
                    </div>
                  </div>

                  {/* Thanh tỷ lệ riêng cho từng nhóm */}
                  <div className="mt-2.5 h-2 w-full rounded-full bg-border/50 overflow-hidden">
                    <div
                      className={`h-full rounded-full ${colors.fill}`}
                      style={{ width: `${Math.max(category.share, 3)}%` }}
                    />
                  </div>
                </div>
              )
            })}
          </div>

          {/* Ghi chú tổng hợp */}
          <div className="mt-6 rounded-lg bg-background p-4 text-xs text-text-muted border border-border">
            Báo cáo tổng hợp từ <strong>{report.summary.totalClubs} câu lạc bộ</strong> với{' '}
            <strong>{report.summary.totalMembers.toLocaleString('vi-VN')} lượt thành viên</strong>.
            Nhấn <em>Xuất CSV</em> để tải toàn bộ bảng số liệu phân tích phục vụ công tác văn hóa doanh nghiệp.
          </div>
        </Card>
      </div>
    </div>
  )
}
