import { useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Calendar,
  CheckCircle2,
  MapPin,
  QrCode,
  Ticket,
  Users,
  XCircle,
} from 'lucide-react'
import { Link, useParams } from 'react-router-dom'

import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent } from '@/components/ui/Dialog'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/toast-context'
import { useAuth } from '@/features/auth/AuthContext'
import { formatFullDate, formatTimeRange } from '@/features/events/event-format'
import { useEventDetail } from '@/features/events/event-query'
import {
  REGISTRATION_STATUS_LABELS,
  useCancelRegistrationMutation,
  useMyRegistrations,
} from '@/features/events/registration'
import { TicketQrCode } from '@/features/tickets/TicketQrCode'
import { cn } from '@/lib/cn'

function InfoField({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <div className="flex flex-col gap-0.5 rounded-lg bg-background p-3">
      <span className="text-[11px] font-bold uppercase tracking-wide text-text-muted">{label}</span>
      <span className="text-sm font-semibold text-text">{value}</span>
      {sub && <span className="text-xs text-text-muted">{sub}</span>}
    </div>
  )
}

const STATUS_ICON: Record<string, React.ReactNode> = {
  REGISTERED: <CheckCircle2 className="size-4" />,
  CHECKED_IN: <CheckCircle2 className="size-4" />,
  WAITLISTED: <Users className="size-4" />,
  CANCELLED: <XCircle className="size-4" />,
}

/** Trang chi tiết vé (/my-tickets/:ticketId) — bám thiết kế QR check-in mobile. */
export function TicketDetailPage() {
  const { ticketId } = useParams<{ ticketId: string }>()
  const { user } = useAuth()
  const { toast } = useToast()
  const registrationsQuery = useMyRegistrations(user?.employeeId)
  const cancelMutation = useCancelRegistrationMutation()
  const [cancelOpen, setCancelOpen] = useState(false)

  const registration = (registrationsQuery.data ?? []).find(
    (record) => record.ticketId === ticketId,
  )
  const eventQuery = useEventDetail(registration?.eventId)

  // ===== Loading =====
  if (registrationsQuery.isPending || (registration && eventQuery.isPending)) {
    return (
      <div role="status" className="flex flex-col gap-4 pb-8">
        <span className="sr-only">Đang tải chi tiết vé…</span>
        <Skeleton variant="block" className="h-10 w-1/2" />
        <Skeleton variant="block" className="h-72 w-full max-w-md" />
      </div>
    )
  }

  // ===== Error =====
  if (registrationsQuery.isError) {
    return (
      <div className="pb-8">
        <ErrorState
          title="Không thể tải vé"
          description="Đã có lỗi khi tải thông tin vé. Vui lòng thử lại."
          onRetry={() => {
            void registrationsQuery.refetch()
          }}
        />
      </div>
    )
  }

  // ===== Không tồn tại =====
  if (!registration) {
    return (
      <div className="flex flex-col items-center gap-4 py-16 text-center">
        <span aria-hidden="true" className="text-text-muted">
          <Ticket className="size-10" />
        </span>
        <h1 className="font-heading text-2xl font-semibold text-navy">Không tìm thấy vé</h1>
        <p className="max-w-md text-sm text-text-muted">
          Vé này không tồn tại hoặc thuộc về tài khoản khác. Đường dẫn có thể đã thay đổi.
        </p>
        <Link
          to="/my-tickets"
          className="inline-flex h-12 items-center rounded-lg bg-primary px-6 text-sm font-semibold text-white transition-colors hover:bg-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Quay lại Vé của tôi
        </Link>
      </div>
    )
  }

  const event = eventQuery.data
  if (!event) {
    // Event đã bị gỡ nhưng record còn — báo lỗi có retry
    return (
      <div className="pb-8">
        <ErrorState
          title="Không tải được thông tin sự kiện"
          description="Sự kiện gắn với vé này tạm thời không khả dụng."
          onRetry={() => {
            void eventQuery.refetch()
          }}
          action={
            <Link
              to="/my-tickets"
              className="inline-flex h-11 items-center rounded-lg border-[1.5px] border-navy px-4 text-sm font-semibold text-navy transition-colors hover:bg-navy hover:text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Vé của tôi
            </Link>
          }
        />
      </div>
    )
  }

  const status = registration.status
  const isActive = status === 'REGISTERED' || status === 'CHECKED_IN'
  const isWaitlist = status === 'WAITLISTED'
  const isCancelled = status === 'CANCELLED'
  // QR hoạt động chỉ khi vé REGISTERED và chưa bị hủy
  const qrActive = isActive && Boolean(registration.qrPayload) && !isCancelled
  const canCancel =
    (status === 'REGISTERED' || status === 'WAITLISTED') &&
    event.status === 'UPCOMING' &&
    !registration.checkedInAt

  const ticketCode = (registration.shortCode ?? registration.ticketId.slice(0, 12)).toUpperCase()

  const handleCancel = () => {
    if (!user) return
    cancelMutation.mutate(
      { registrationId: registration.id, employeeId: user.employeeId },
      {
        onSuccess: () => {
          setCancelOpen(false)
          toast('Đã hủy đăng ký. Vé của bạn chuyển sang trạng thái đã hủy.', {
            variant: 'success',
          })
        },
        onError: () => {
          setCancelOpen(false)
          toast('Không thể hủy đăng ký lúc này. Vui lòng thử lại.', { variant: 'error' })
        },
      },
    )
  }

  return (
    <div className="flex flex-col gap-5 pb-8">
      {/* Breadcrumb */}
      <nav aria-label="Đường dẫn trang" className="text-sm text-text-muted">
        <Link
          to="/my-tickets"
          className="inline-flex items-center gap-1.5 transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          <ArrowLeft aria-hidden="true" className="size-4" />
          Vé của tôi
        </Link>
      </nav>

      <div className="grid grid-cols-1 gap-5 lg:grid-cols-12">
        {/* ===== Thẻ vé ===== */}
        <div className="flex flex-col gap-4 lg:col-span-7">
          <div className="overflow-hidden rounded-xl border border-border bg-surface shadow-overlay">
            {/* Header branding */}
            <div className="flex flex-col gap-2 bg-navy px-5 py-4 text-white">
              <span className="text-[11px] font-bold uppercase tracking-widest text-white/70">
                Mỹ Lan Connect • Vé điện tử
              </span>
              <h1 className="font-heading text-lg font-bold leading-snug md:text-xl">
                {event.title}
              </h1>
              <div className="flex flex-wrap items-center gap-2">
                <span
                  className={cn(
                    'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold',
                    isCancelled
                      ? 'bg-white/15 text-white/80'
                      : isWaitlist
                        ? 'bg-gold/25 text-gold'
                        : 'bg-teal/25 text-teal',
                  )}
                >
                  {STATUS_ICON[status]}
                  {REGISTRATION_STATUS_LABELS[status]}
                </span>
                <span className="rounded-full bg-white/15 px-2.5 py-0.5 font-mono text-xs font-semibold">
                  {ticketCode}
                </span>
              </div>
            </div>

            {/* QR hoặc trạng thái vô hiệu */}
            <div className="flex flex-col items-center gap-3 border-b border-dashed border-border px-5 py-6">
              {qrActive ? (
                <TicketQrCode ticketId={registration.ticketId} ticketCode={ticketCode} />
              ) : (
                <div
                  role="img"
                  aria-label={
                    isCancelled
                      ? 'Vé đã hủy — mã QR bị vô hiệu hóa'
                      : 'Vé chưa kích hoạt — mã QR sẽ hiển thị khi được xác nhận'
                  }
                  className="flex size-44 flex-col items-center justify-center gap-2 rounded-lg border-2 border-dashed border-border bg-background p-4 text-center"
                >
                  <QrCode aria-hidden="true" className="size-10 text-text-muted" />
                  <span className="text-xs font-semibold text-text-muted">
                    {isCancelled
                      ? 'Mã QR đã vô hiệu'
                      : isWaitlist
                        ? 'Vé chờ chưa kích hoạt'
                        : 'Mã QR chưa khả dụng'}
                  </span>
                </div>
              )}
              {isWaitlist && !isCancelled && (
                <p className="text-center text-xs text-text-muted">
                  {`Vị trí hàng chờ: #${registration.queuePosition ?? '?'} — mã QR sẽ hoạt động khi bạn được xác nhận.`}
                </p>
              )}
            </div>

            {/* Thông tin */}
            <div className="grid grid-cols-1 gap-3 px-5 py-4 sm:grid-cols-2">
              {/* Record từ seed sync có thể thiếu thông tin — fallback từ AuthContext */}
              <InfoField
                label="Người tham dự"
                value={registration.attendeeName || user?.fullName || '—'}
              />
              <InfoField
                label="Mã nhân viên"
                value={registration.employeeCode || user?.employeeId || '—'}
              />
              <InfoField
                label="Phòng ban"
                value={registration.department || user?.department || '—'}
              />
              <InfoField
                label="Thời gian"
                value={formatFullDate(event.startAt)}
                sub={formatTimeRange(event.startAt, event.endAt)}
              />
              <div className="flex flex-col gap-0.5 rounded-lg bg-background p-3 sm:col-span-2">
                <span className="text-[11px] font-bold uppercase tracking-wide text-text-muted">
                  Địa điểm
                </span>
                <span className="text-sm font-semibold text-text">{event.locationName}</span>
                <span className="text-xs text-text-muted">{event.locationAddress}</span>
              </div>
              <div className="flex items-center justify-between rounded-lg bg-background p-3 sm:col-span-2">
                <span className="flex flex-col">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-text-muted">
                    Điểm gắn kết dự kiến
                  </span>
                  <span className="flex items-center gap-1 text-sm font-bold text-teal">
                    <Award aria-hidden="true" className="size-4" />
                    {`+${event.engagementPoints}`}
                  </span>
                </span>
                <span className="flex flex-col items-end">
                  <span className="text-[11px] font-bold uppercase tracking-wide text-text-muted">
                    Trạng thái vé
                  </span>
                  <span className="text-sm font-semibold text-text">
                    {REGISTRATION_STATUS_LABELS[status]}
                  </span>
                </span>
              </div>
            </div>

            {/* Hướng dẫn */}
            <div className="flex items-start gap-2 border-t border-border bg-background px-5 py-4">
              <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-teal" />
              <p className="text-xs leading-relaxed text-text-muted">
                {qrActive
                  ? 'Đưa mã QR cho nhân viên check-in tại sảnh trước khi vào sự kiện. Vé được lưu cục bộ nên vẫn quét được khi mất kết nối.'
                  : 'Vé này chưa có mã QR hoạt động. Ban tổ chức sẽ cập nhật trạng thái khi có thay đổi.'}
              </p>
            </div>
          </div>

          {/* Hành động */}
          <div className="flex flex-wrap items-center gap-3">
            <Link
              to={`/events/${event.id}`}
              className={cn(
                'inline-flex h-12 items-center justify-center gap-2 rounded-lg border-[1.5px] border-navy px-5 text-sm font-semibold text-navy transition-colors hover:bg-navy hover:text-white',
                'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
              )}
            >
              Xem chi tiết sự kiện
              <ArrowRight aria-hidden="true" className="size-4" />
            </Link>
            {canCancel && (
              <Button variant="danger" onClick={() => setCancelOpen(true)}>
                Hủy đăng ký
              </Button>
            )}
          </div>
        </div>

        {/* ===== Cột phụ ===== */}
        <aside aria-label="Quy định check-in" className="lg:col-span-5">
          <div className="flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-card">
            <div className="flex items-center gap-2">
              <Calendar aria-hidden="true" className="size-5 text-primary" />
              <h2 className="font-heading text-base font-bold text-navy">Trước ngày diễn ra</h2>
            </div>
            <ul className="flex flex-col gap-2.5 text-xs leading-relaxed text-text-muted">
              <li className="flex items-start gap-2">
                <Calendar aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-teal" />
                {`${formatFullDate(event.startAt)} · ${formatTimeRange(event.startAt, event.endAt)}`}
              </li>
              <li className="flex items-start gap-2">
                <MapPin aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-teal" />
                {`${event.locationName} — ${event.locationAddress}`}
              </li>
              <li className="flex items-start gap-2">
                <Users aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-teal" />
                {`Đơn vị chủ trì: ${event.hostDepartment}`}
              </li>
            </ul>
            <p className="text-xs leading-relaxed text-text-muted">
              Nếu bạn không thể tham dự, vui lòng hủy đăng ký trước để nhường chỗ cho đồng nghiệp
              khác.
            </p>
          </div>
        </aside>
      </div>

      {/* ===== Dialog xác nhận hủy ===== */}
      <Dialog open={cancelOpen} onOpenChange={setCancelOpen}>
        <DialogContent
          title="Hủy đăng ký sự kiện?"
          description={`Vé “${event.title}” sẽ chuyển sang trạng thái đã hủy và mã QR bị vô hiệu.`}
        >
          <div className="flex flex-col gap-4">
            <p className="text-sm text-text-muted">
              Hành động này không thể hoàn tác trong bản mô phỏng này. Bạn có thể đăng ký lại nếu sự
              kiện vẫn còn chỗ.
            </p>
            <div className="flex flex-col gap-2 sm:flex-row sm:justify-end">
              <Button variant="secondary" onClick={() => setCancelOpen(false)}>
                Giữ lại vé
              </Button>
              <Button variant="danger" loading={cancelMutation.isPending} onClick={handleCancel}>
                Xác nhận hủy
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
