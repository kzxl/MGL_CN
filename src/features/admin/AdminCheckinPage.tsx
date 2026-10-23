import { useState } from 'react'
import {
  AlertTriangle,
  CheckCircle2,
  Clock3,
  MapPin,
  QrCode,
  RotateCcw,
  ScanLine,
  Ticket,
  UserRound,
} from 'lucide-react'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { checkinTicket, type CheckinResult } from '@/features/admin/admin-checkin-service'
import { formatFullDate, formatTimeRange } from '@/features/events/event-format'
import { isApiMode } from '@/lib/api-client'

type ScannedCheckin = CheckinResult & { scannedAt: string }

export function AdminCheckinPage() {
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<CheckinResult | null>(null)
  const [error, setError] = useState('')
  const [history, setHistory] = useState<ScannedCheckin[]>([])

  async function submit(rawCode: string) {
    const trimmed = rawCode.trim()
    if (!trimmed || loading) return
    setLoading(true)
    setError('')
    setResult(null)
    try {
      const checkedIn = await checkinTicket(trimmed)
      const scannedAt = new Date().toISOString()
      setResult(checkedIn)
      setHistory((current) => [{ ...checkedIn, scannedAt }, ...current].slice(0, 6))
      setCode('')
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Không thể check-in vé này.')
    } finally {
      setLoading(false)
    }
  }

  function reset() {
    setResult(null)
    setError('')
    setCode('')
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs text-text-muted">
            <span className="size-2 rounded-full bg-teal" />
            {isApiMode() ? 'Kết nối trực tiếp máy chủ' : 'Chế độ mô phỏng · dữ liệu cục bộ'}
          </div>
          <h1 className="text-3xl font-bold text-navy">Check-in sự kiện</h1>
          <p className="mt-2 max-w-2xl text-sm text-text-muted">
            Quét mã QR trên vé điện tử hoặc nhập mã vé để xác nhận điểm danh tại sảnh. Hệ thống chặn
            quét trùng và cảnh báo vé đã hủy.
          </p>
        </div>
        <Badge variant="info" className="self-start">
          Dành cho HR / Ban tổ chức
        </Badge>
      </header>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)]">
        <div className="space-y-5">
          <Card className="p-5 sm:p-6">
            <div className="flex items-center gap-2">
              <ScanLine aria-hidden="true" className="size-5 text-primary" />
              <h2 className="font-heading text-xl font-bold text-navy">Quét hoặc nhập mã vé</h2>
            </div>
            <form
              className="mt-5 flex flex-col gap-3 sm:flex-row"
              onSubmit={(event) => {
                event.preventDefault()
                void submit(code)
              }}
            >
              <label className="relative flex-1">
                <span className="sr-only">Mã vé QR</span>
                <QrCode
                  aria-hidden="true"
                  className="absolute left-4 top-1/2 size-5 -translate-y-1/2 text-primary"
                />
                <input
                  value={code}
                  onChange={(event) => setCode(event.target.value)}
                  placeholder="mylan-connect://ticket/… hoặc mã vé 12 ký tự"
                  autoComplete="off"
                  autoFocus
                  className="h-12 w-full rounded-lg border border-border bg-background pl-12 pr-4 font-mono text-sm outline-none focus:border-primary"
                />
              </label>
              <Button type="submit" size="lg" loading={loading} disabled={!code.trim()}>
                Xác nhận check-in
              </Button>
            </form>
            <p className="mt-3 text-xs text-text-muted">
              Mẹo: máy quét QR của quầy check-in hoạt động như bàn phím — quét xong mã sẽ tự điền và
              gửi biểu mẫu.
            </p>
          </Card>

          {result && (
            <section
              aria-live="polite"
              className="overflow-hidden rounded-xl border border-teal/30 bg-surface shadow-card"
            >
              <div className="flex flex-col items-center gap-2 bg-teal/10 px-5 py-6 text-center">
                <span className="relative flex size-16 items-center justify-center rounded-full bg-teal text-white shadow-lg">
                  <CheckCircle2 aria-hidden="true" className="size-9" />
                </span>
                <p className="mt-1 text-xs font-bold uppercase tracking-wide text-teal">
                  Xác nhận có mặt lúc{' '}
                  {new Date(result.checkedInAt).toLocaleTimeString('vi-VN', {
                    hour: '2-digit',
                    minute: '2-digit',
                  })}
                </p>
                <h2 className="font-heading text-2xl font-bold text-navy">
                  Chào mừng {result.attendee.name}!
                </h2>
                <p className="text-sm text-text-muted">Đã hoàn tất thủ tục check-in sự kiện.</p>
              </div>
              <div className="grid gap-3 p-5 sm:grid-cols-2">
                <div className="rounded-lg bg-background p-4">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-text-muted">
                    Người tham dự
                  </span>
                  <p className="mt-1 flex items-center gap-2 text-sm font-bold text-navy">
                    <UserRound aria-hidden="true" className="size-4 text-primary" />
                    {result.attendee.name}
                  </p>
                  <p className="mt-1 text-xs text-text-muted">
                    {result.attendee.employeeId} · {result.attendee.department}
                  </p>
                </div>
                <div className="rounded-lg bg-background p-4">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-text-muted">
                    Sự kiện
                  </span>
                  <p className="mt-1 flex items-center gap-2 text-sm font-bold text-navy">
                    <Ticket aria-hidden="true" className="size-4 text-primary" />
                    {result.event.title}
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-text-muted">
                    <Clock3 className="size-3" />
                    {formatFullDate(result.event.startAt)} ·{' '}
                    {formatTimeRange(result.event.startAt, result.event.endAt)}
                  </p>
                  <p className="mt-1 flex items-center gap-1 text-xs text-text-muted">
                    <MapPin className="size-3" />
                    {result.event.location}
                  </p>
                </div>
              </div>
              <div className="flex justify-end border-t border-border px-5 py-4">
                <Button variant="secondary" onClick={reset}>
                  <RotateCcw aria-hidden="true" className="size-4" />
                  Quét vé tiếp theo
                </Button>
              </div>
            </section>
          )}

          {error && (
            <section
              role="alert"
              aria-live="assertive"
              className="rounded-xl border border-error/30 bg-error/5 p-5"
            >
              <div className="flex items-start gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-error/15 text-error">
                  <AlertTriangle aria-hidden="true" className="size-6" />
                </span>
                <div>
                  <p className="text-xs font-bold uppercase tracking-wide text-error">
                    Không thể xác thực vé
                  </p>
                  <h2 className="mt-1 font-heading text-lg font-bold text-navy">
                    Từ chối check-in
                  </h2>
                  <p className="mt-1 text-sm text-text-muted">{error}</p>
                </div>
              </div>
              <div className="mt-4 flex flex-wrap gap-2">
                <Button variant="secondary" onClick={reset}>
                  Thử mã khác
                </Button>
              </div>
            </section>
          )}

          <Card className="p-5">
            <h2 className="font-heading text-lg font-bold text-navy">Lượt check-in trong phiên</h2>
            {history.length === 0 ? (
              <p className="mt-3 text-sm text-text-muted">
                Chưa có lượt check-in nào. Kết quả quét thành công sẽ xuất hiện tại đây.
              </p>
            ) : (
              <ul className="mt-4 divide-y divide-border">
                {history.map((item) => (
                  <li key={`${item.id}-${item.scannedAt}`} className="flex items-start gap-3 py-3">
                    <CheckCircle2 aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-teal" />
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-bold text-navy">{item.attendee.name}</p>
                      <p className="truncate text-xs text-text-muted">
                        {item.attendee.employeeId} · {item.event.title}
                      </p>
                    </div>
                    <span className="shrink-0 text-xs text-text-muted">
                      {new Date(item.scannedAt).toLocaleTimeString('vi-VN', {
                        hour: '2-digit',
                        minute: '2-digit',
                      })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </Card>
        </div>

        <aside className="space-y-4">
          <Card className="p-5">
            <h2 className="font-heading text-lg font-bold text-navy">Quy trình tại quầy</h2>
            <ol className="mt-4 space-y-3 text-sm text-text-muted">
              <li className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  1
                </span>
                Mở trang này trên máy tính hoặc tablet tại sảnh.
              </li>
              <li className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  2
                </span>
                Quét mã QR động trên vé của nhân viên.
              </li>
              <li className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  3
                </span>
                Đối chiếu họ tên, mã nhân viên và phòng ban hiển thị.
              </li>
              <li className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  4
                </span>
                Nếu hệ thống báo vé đã quét, mời nhân viên tới bàn hỗ trợ.
              </li>
            </ol>
          </Card>
          <Card className="bg-navy p-5 text-white">
            <QrCode aria-hidden="true" className="size-8 text-gold" />
            <h2 className="mt-3 font-heading text-lg font-bold">Cần hỗ trợ?</h2>
            <p className="mt-2 text-sm text-white/75">
              Liên hệ IT Helpdesk Ext: 8888 hoặc Ban Văn hóa Doanh nghiệp để cấp lại quyền check-in.
            </p>
          </Card>
        </aside>
      </div>
    </div>
  )
}
