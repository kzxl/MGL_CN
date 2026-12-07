import { useEffect, useRef, useState } from 'react'
import {
  AlertTriangle,
  Camera,
  CameraOff,
  CheckCircle2,
  Clock3,
  Download,
  HelpCircle,
  MapPin,
  QrCode,
  RotateCcw,
  ScanLine,
  Sparkles,
  Ticket,
  UserRound,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { checkinTicket, type CheckinResult } from '@/features/admin/admin-checkin-service'
import { getApiAdminEvents } from '@/features/admin/admin-api-service'
import { formatFullDate, formatTimeRange } from '@/features/events/event-format'
import { ApiError, isApiMode } from '@/lib/api-client'

type ScannedCheckin = CheckinResult & { scannedAt: string }

interface ErrorStateDetail {
  title: string
  message: string
  hint: string
}

const TEST_SCENARIOS = [
  {
    caseName: 'Vé hợp lệ (Chưa check-in)',
    code: 'BD019',
    desc: 'Nguyễn Văn Hùng · Giải Cầu Lông Giao Hữu',
    variant: 'success' as const,
    expected: 'Xác thực thành công, ghi nhận ca trực và giờ có mặt.',
  },
  {
    caseName: 'Vé đã check-in trước đó (Trùng vé)',
    code: 'BD001',
    desc: 'Trần Toàn Hữu Tiến · Đã quét 16/11 08:15',
    variant: 'warning' as const,
    expected: 'Cảnh báo vé trùng kèm thời điểm đã check-in.',
  },
  {
    caseName: 'Vé đã bị hủy đăng ký',
    code: 'BD021',
    desc: 'Quách Trung Chỉnh · Đã hủy tham gia',
    variant: 'error' as const,
    expected: 'Báo lỗi vé đã hủy, từ chối vào cửa.',
  },
  {
    caseName: 'Mã vé không tồn tại',
    code: 'KHONG_CO_THUC',
    desc: 'Mã vé ngẫu nhiên ngoài hệ thống',
    variant: 'neutral' as const,
    expected: 'Báo lỗi mã không hợp lệ hoặc sai định dạng.',
  },
]

export function AdminCheckinPage() {
  const [code, setCode] = useState('')
  const [loading, setLoading] = useState(false)
  const [result, setResult] = useState<CheckinResult | null>(null)
  const [errorDetail, setErrorDetail] = useState<ErrorStateDetail | null>(null)
  const [history, setHistory] = useState<ScannedCheckin[]>([])
  const [selectedEventId, setSelectedEventId] = useState<string>('ALL')

  // Camera QR scanner state
  const [isCameraActive, setIsCameraActive] = useState(false)
  const [cameraError, setCameraError] = useState('')
  const videoRef = useRef<HTMLVideoElement | null>(null)
  const streamRef = useRef<MediaStream | null>(null)

  // Load events for event picker
  const eventsQuery = useQuery({
    queryKey: ['admin', 'checkin', 'events'],
    queryFn: getApiAdminEvents,
    enabled: isApiMode(),
  })
  const events = eventsQuery.data ?? []

  const selectedEvent = events.find((e) => e.id === selectedEventId)
  const eventCheckinCount = history.filter(
    (h) => selectedEventId === 'ALL' || h.event.id === selectedEventId,
  ).length

  async function submit(rawCode: string) {
    const trimmed = rawCode.trim()
    if (!trimmed || loading) return
    setLoading(true)
    setErrorDetail(null)
    setResult(null)

    try {
      const checkedIn = await checkinTicket(trimmed)
      // Check event mismatch if an event is selected
      if (selectedEventId !== 'ALL' && checkedIn.event.id !== selectedEventId) {
        setErrorDetail({
          title: 'Vé không khớp sự kiện đang chọn',
          message: `Vé này thuộc sự kiện "${checkedIn.event.title}", không phải sự kiện bạn đang trực check-in.`,
          hint: 'Vui lòng kiểm tra lại sự kiện hoặc chuyển bộ lọc sang sự kiện tương ứng.',
        })
        return
      }

      const scannedAt = new Date().toISOString()
      setResult(checkedIn)
      setHistory((current) => [{ ...checkedIn, scannedAt }, ...current].slice(0, 50))
      setCode('')
    } catch (caught) {
      if (caught instanceof ApiError) {
        if (caught.code === 'ALREADY_CHECKED_IN') {
          setErrorDetail({
            title: 'Vé đã check-in trước đó',
            message: caught.message,
            hint: 'Người tham dự đã hoàn tất thủ tục trước đó. Vui lòng kiểm tra lịch sử quét bên dưới nếu nghi ngờ quét trùng.',
          })
        } else if (caught.code === 'TICKET_CANCELLED') {
          setErrorDetail({
            title: 'Vé đã bị hủy đăng ký',
            message: caught.message,
            hint: 'Người tham dự đã hủy đăng ký sự kiện này. Vui lòng hướng dẫn đăng ký lại trên ứng dụng nếu sự kiện còn chỗ.',
          })
        } else if (caught.code === 'TICKET_NOT_FOUND' || caught.status === 404) {
          setErrorDetail({
            title: 'Mã vé không tồn tại',
            message: 'Không tìm thấy vé tương ứng với mã hoặc mã chưa được đăng ký.',
            hint: 'Kiểm tra kỹ 12 ký tự mã vé, hoặc đề nghị nhân viên mở mã QR động trên ứng dụng Mỹ Lan Connect.',
          })
        } else {
          setErrorDetail({
            title: 'Từ chối check-in',
            message: caught.message,
            hint: 'Vui lòng đối chiếu thông tin người tham gia hoặc liên hệ bàn điều phối.',
          })
        }
      } else {
        const msg = caught instanceof Error ? caught.message : 'Không thể check-in vé này.'
        setErrorDetail({
          title: 'Lỗi xác thực vé',
          message: msg,
          hint: 'Kiểm tra lại kết nối mạng hoặc thử lại mã khác.',
        })
      }
    } finally {
      setLoading(false)
    }
  }

  function reset() {
    setResult(null)
    setErrorDetail(null)
    setCode('')
  }

  // Camera QR Scanning logic
  useEffect(() => {
    if (!isCameraActive) {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop())
        streamRef.current = null
      }
      return
    }

    let active = true
    setCameraError('')

    async function startCamera() {
      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: { facingMode: 'environment', width: { ideal: 640 }, height: { ideal: 480 } },
        })
        if (!active) {
          stream.getTracks().forEach((t) => t.stop())
          return
        }
        streamRef.current = stream
        if (videoRef.current) {
          videoRef.current.srcObject = stream
          await videoRef.current.play()
        }

        // Native BarcodeDetector if supported
        if ('BarcodeDetector' in window) {
          const barcodeDetector = new (window as unknown as {
            BarcodeDetector: new (opts: { formats: string[] }) => {
              detect: (video: HTMLVideoElement) => Promise<Array<{ rawValue: string }>>
            }
          }).BarcodeDetector({ formats: ['qr_code'] })

          const interval = setInterval(async () => {
            if (!active || !videoRef.current) return
            try {
              const barcodes = await barcodeDetector.detect(videoRef.current)
              if (barcodes.length > 0 && barcodes[0]?.rawValue) {
                const detectedCode = barcodes[0].rawValue
                setIsCameraActive(false)
                clearInterval(interval)
                void submit(detectedCode)
              }
            } catch {
              // Ignore detect frame errors
            }
          }, 350)

          return () => clearInterval(interval)
        }
      } catch (err) {
        if (!active) return
        setCameraError(
          err instanceof Error
            ? `Không thể mở camera: ${err.message}`
            : 'Không thể truy cập camera trên thiết bị.',
        )
      }
    }

    void startCamera()

    return () => {
      active = false
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((t) => t.stop())
        streamRef.current = null
      }
    }
  }, [isCameraActive])

  function exportCsv() {
    if (history.length === 0) return
    const headers = [
      'STT',
      'Mã vé',
      'Họ và tên',
      'Mã nhân viên',
      'Phòng ban',
      'Sự kiện',
      'Thời gian quét',
      'Trạng thái',
    ]
    const rows = history.map((item, idx) => [
      idx + 1,
      item.id,
      `"${item.attendee.name.replace(/"/g, '""')}"`,
      item.attendee.employeeId,
      `"${item.attendee.department.replace(/"/g, '""')}"`,
      `"${item.event.title.replace(/"/g, '""')}"`,
      new Date(item.scannedAt).toLocaleString('vi-VN'),
      'Đã check-in',
    ])
    const csvContent =
      '\uFEFF' + [headers.join(','), ...rows.map((r) => r.join(','))].join('\r\n')
    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' })
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = `checkin-ca-truc-${new Date().toISOString().slice(0, 10)}.csv`
    a.click()
    URL.revokeObjectURL(url)
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
        <div>
          <div className="mb-2 flex items-center gap-2 text-xs text-text-muted">
            <span className="size-2 rounded-full bg-teal" />
            {isApiMode() ? 'Kết nối trực tiếp máy chủ' : 'Chế độ mô phỏng · dữ liệu cục bộ'}
          </div>
          <h1 className="text-3xl font-bold text-navy">Quầy Check-in sự kiện</h1>
          <p className="mt-2 max-w-2xl text-sm text-text-muted">
            Xác thực vé điện tử tại sảnh sự kiện, kiểm soát ca trực, tự động phát hiện vé trùng hoặc
            vé đã hủy.
          </p>
        </div>
        <div className="flex items-center gap-2">
          {history.length > 0 && (
            <Button size="sm" variant="secondary" onClick={exportCsv}>
              <Download className="mr-1 size-4" />
              Xuất CSV ca trực ({history.length})
            </Button>
          )}
          <Badge variant="info">Dành cho HR / Ban tổ chức</Badge>
        </div>
      </header>

      {/* Event Selection & Session Metrics Banner */}
      <Card className="p-4 sm:p-5">
        <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex-1 max-w-md">
            <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-text-muted">
              Chọn sự kiện trực quầy
            </label>
            <Select
              value={selectedEventId}
              onChange={(e) => {
                setSelectedEventId(e.target.value)
                reset()
              }}
              options={[
                { value: 'ALL', label: 'Tất cả sự kiện đang diễn ra' },
                ...events.map((e) => ({
                  value: e.id,
                  label: `${e.title} (${e.registered_count} đăng ký)`,
                })),
              ]}
            />
          </div>
          {selectedEvent && (
            <div className="flex flex-wrap items-center gap-4 border-t border-border pt-3 sm:border-t-0 sm:pt-0">
              <div className="rounded-lg bg-background p-3 text-center">
                <span className="text-xs text-text-muted">Tổng đăng ký</span>
                <p className="text-lg font-bold text-navy">{selectedEvent.registered_count}</p>
              </div>
              <div className="rounded-lg bg-background p-3 text-center">
                <span className="text-xs text-text-muted">Đã quét trong ca</span>
                <p className="text-lg font-bold text-teal">{eventCheckinCount}</p>
              </div>
              <div className="rounded-lg bg-background p-3 text-center">
                <span className="text-xs text-text-muted">Địa điểm</span>
                <p className="max-w-[160px] truncate text-xs font-semibold text-navy">
                  {selectedEvent.location}
                </p>
              </div>
            </div>
          )}
        </div>
      </Card>

      <div className="grid items-start gap-5 lg:grid-cols-[minmax(0,1.4fr)_minmax(280px,0.8fr)]">
        <div className="space-y-5">
          {/* Check-in Input Card */}
          <Card className="p-5 sm:p-6">
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <ScanLine aria-hidden="true" className="size-5 text-primary" />
                <h2 className="font-heading text-xl font-bold text-navy">Nhập hoặc quét mã vé</h2>
              </div>
              <Button
                size="sm"
                variant="secondary"
                onClick={() => setIsCameraActive((prev) => !prev)}
              >
                {isCameraActive ? (
                  <>
                    <CameraOff className="mr-1.5 size-4 text-error" />
                    Tắt camera
                  </>
                ) : (
                  <>
                    <Camera className="mr-1.5 size-4 text-primary" />
                    Quét bằng Camera
                  </>
                )}
              </Button>
            </div>

            {/* Camera Viewfinder */}
            {isCameraActive && (
              <div className="mt-4 overflow-hidden rounded-xl border border-primary/40 bg-black/90 p-4 text-center">
                <video
                  ref={videoRef}
                  className="mx-auto max-h-64 w-full max-w-sm rounded-lg object-cover"
                  playsInline
                  muted
                />
                <p className="mt-2 text-xs text-white/80">
                  Hướng camera vào mã QR trên vé điện tử của nhân viên.
                </p>
                {cameraError && (
                  <p className="mt-2 text-xs font-semibold text-error">{cameraError}</p>
                )}
              </div>
            )}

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
                  placeholder="Nhập mã vé 12 ký tự hoặc URL QR…"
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
              Mẹo: Máy quét mã vạch cầm tay hoặc camera điện thoại sẽ tự động điền và gửi mã vé ngay
              lập tức.
            </p>
            {/* Bảng mã mẫu kiểm thử nhanh các kịch bản check-in */}
            <div className="mt-5 rounded-xl border border-border/70 bg-surface-elevated p-4">
              <div className="flex flex-col gap-1 sm:flex-row sm:items-center sm:justify-between border-b border-border/60 pb-2.5">
                <div className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-navy">
                  <Sparkles className="size-3.5 text-gold" />
                  Bảng mã mẫu kiểm chứng phân tách lỗi Check-in
                </div>
                <span className="text-[11px] text-text-muted">Bấm [Thử ngay] để tự động điền & kiểm chứng lỗi</span>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-2">
                {TEST_SCENARIOS.map((scenario) => (
                  <div
                    key={scenario.code}
                    className="flex items-center justify-between gap-2 rounded-lg border border-border/60 bg-surface p-2.5 text-xs shadow-sm hover:border-primary/40 transition-colors"
                  >
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <Badge variant={scenario.variant}>{scenario.code}</Badge>
                        <span className="font-semibold text-navy truncate">{scenario.caseName}</span>
                      </div>
                      <p className="mt-1 text-[11px] text-text-muted truncate">{scenario.desc}</p>
                      <p className="text-[10px] text-teal truncate font-medium">→ {scenario.expected}</p>
                    </div>
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      className="shrink-0 text-xs h-7 px-2.5 font-bold"
                      onClick={() => {
                        setCode(scenario.code)
                        void submit(scenario.code)
                      }}
                    >
                      Thử ngay
                    </Button>
                  </div>
                ))}
              </div>
            </div>
          </Card>

          {/* Success Result Banner */}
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
                    second: '2-digit',
                  })}
                </p>
                <h2 className="font-heading text-2xl font-bold text-navy">
                  Chào mừng {result.attendee.name}!
                </h2>
                <p className="text-sm text-text-muted">Đã hoàn tất thủ tục check-in thành công.</p>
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

          {/* Specific Error Guidance Banner */}
          {errorDetail && (
            <section
              role="alert"
              aria-live="assertive"
              className="rounded-xl border border-error/30 bg-error/5 p-5 shadow-card"
            >
              <div className="flex items-start gap-3">
                <span className="flex size-11 shrink-0 items-center justify-center rounded-full bg-error/15 text-error">
                  <AlertTriangle aria-hidden="true" className="size-6" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-2">
                    <Badge variant="error">Từ chối check-in</Badge>
                    <span className="text-xs font-bold text-error">{errorDetail.title}</span>
                  </div>
                  <h2 className="mt-2 font-heading text-lg font-bold text-navy">
                    {errorDetail.message}
                  </h2>
                  <div className="mt-3 flex items-start gap-2 rounded-lg bg-surface p-3 text-xs text-text-muted border border-border">
                    <HelpCircle className="size-4 shrink-0 text-primary mt-0.5" />
                    <div>
                      <strong className="text-navy">Hướng xử lý tại quầy:</strong>
                      <p className="mt-0.5">{errorDetail.hint}</p>
                    </div>
                  </div>
                </div>
              </div>
              <div className="mt-4 flex justify-end gap-2 border-t border-error/20 pt-3">
                <Button variant="secondary" onClick={reset}>
                  <RotateCcw className="mr-1 size-4" />
                  Thử lại / Quét mã khác
                </Button>
              </div>
            </section>
          )}

          {/* Session Scan History Table */}
          <Card className="p-5">
            <div className="flex items-center justify-between">
              <h2 className="font-heading text-lg font-bold text-navy">
                Lịch sử quét trong ca trực ({history.length})
              </h2>
              {history.length > 0 && (
                <button
                  type="button"
                  onClick={() => setHistory([])}
                  className="text-xs text-text-muted hover:text-navy"
                >
                  Xóa lịch sử ca
                </button>
              )}
            </div>
            {history.length === 0 ? (
              <p className="mt-3 text-sm text-text-muted">
                Chưa có lượt check-in nào trong ca hiện tại. Kết quả quét thành công sẽ được ghi nhận
                tại đây.
              </p>
            ) : (
              <div className="mt-4 overflow-x-auto">
                <table className="w-full min-w-[500px] text-left text-sm">
                  <thead className="bg-background text-xs uppercase text-text-muted">
                    <tr>
                      <th className="p-3">Người tham dự</th>
                      <th className="p-3">Sự kiện</th>
                      <th className="p-3">Thời gian</th>
                      <th className="p-3 text-right">Trạng thái</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {history.map((item) => (
                      <tr key={`${item.id}-${item.scannedAt}`} className="hover:bg-background/40">
                        <td className="p-3">
                          <p className="font-bold text-navy">{item.attendee.name}</p>
                          <p className="text-xs text-text-muted">
                            {item.attendee.employeeId} · {item.attendee.department}
                          </p>
                        </td>
                        <td className="p-3">
                          <p className="max-w-xs truncate text-xs font-semibold text-navy">
                            {item.event.title}
                          </p>
                        </td>
                        <td className="p-3 text-xs text-text-muted">
                          {new Date(item.scannedAt).toLocaleTimeString('vi-VN', {
                            hour: '2-digit',
                            minute: '2-digit',
                            second: '2-digit',
                          })}
                        </td>
                        <td className="p-3 text-right">
                          <Badge variant="success">Hợp lệ</Badge>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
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
                Chọn đúng sự kiện đang trực check-in trên thanh chọn bên trên.
              </li>
              <li className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  2
                </span>
                Quét mã QR bằng đầu đọc cầm tay hoặc bật tính năng máy ảnh.
              </li>
              <li className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  3
                </span>
                Đối chiếu họ tên, mã nhân viên và đơn vị của người tham dự.
              </li>
              <li className="flex gap-3">
                <span className="flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-xs font-bold text-primary">
                  4
                </span>
                Nếu hệ thống báo vé đã quét hoặc bị hủy, mời nhân viên đến bàn điều phối hỗ trợ.
              </li>
            </ol>
          </Card>
          <Card className="bg-navy p-5 text-white">
            <QrCode aria-hidden="true" className="size-8 text-gold" />
            <h2 className="mt-3 font-heading text-lg font-bold">Số nội bộ Helpdesk (8888)</h2>
            <p className="mt-2 text-sm text-white/75">
              Liên hệ IT Helpdesk hoặc Ban Văn hóa Doanh nghiệp khi có sự cố phát sinh về vé hoặc cần
              hỗ trợ đặc biệt.
            </p>
          </Card>
        </aside>
      </div>
    </div>
  )
}
