import { useEffect, useRef, useState } from 'react'
import { AlertCircle, Calendar, Clock, MapPin, Ticket, Users, WifiOff } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Checkbox'
import { Input } from '@/components/ui/Input'
import { ResponsiveSheet } from '@/components/ui/ResponsiveSheet'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/toast-context'
import { useAuth } from '@/features/auth/AuthContext'
import { formatFullDate, formatTimeRange } from '@/features/events/event-format'
import { RegistrationSuccess } from '@/features/events/registration/RegistrationSuccess'
import { useRegisterMutation } from '@/features/events/registration/registration-query'
import type { EventRegistration } from '@/features/events/registration/registration-types'
import type { EventItem } from '@/features/events/event-types'
import { ApiError, isApiMode } from '@/lib/api-client'
import { cn } from '@/lib/cn'

export interface EventRegistrationSheetProps {
  event: EventItem
  open: boolean
  onOpenChange: (open: boolean) => void
}

/**
 * Sheet xác nhận đăng ký / danh sách chờ.
 * - ResponsiveSheet: desktop modal giữa, mobile bottom sheet.
 * - Validation bằng text + focus error summary (role="alert").
 * - Chống double-submit bằng ref guard; lỗi service giữ nguyên form.
 */
export function EventRegistrationSheet({ event, open, onOpenChange }: EventRegistrationSheetProps) {
  const { user } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const registerMutation = useRegisterMutation()

  const [note, setNote] = useState('')
  const [emergencyContact, setEmergencyContact] = useState('')
  const [acceptedConditions, setAcceptedConditions] = useState(false)
  const [acceptedRules, setAcceptedRules] = useState(false)
  const [validationErrors, setValidationErrors] = useState<string[]>([])
  const [success, setSuccess] = useState<EventRegistration | null>(null)

  const errorSummaryRef = useRef<HTMLDivElement>(null)
  const submittingRef = useRef(false)

  // Danh sách chờ chỉ có ở mock mode; backend API chưa hỗ trợ WAITLISTED/queuePosition.
  const waitlistSupported = !isApiMode()
  const isWaitlist = waitlistSupported && event.availability === 'FULL_WAITLIST'
  const isFullWithoutWaitlist = !waitlistSupported && event.availability === 'FULL_WAITLIST'
  const isFullError =
    registerMutation.error instanceof ApiError && registerMutation.error.code === 'EVENT_FULL'
  const isPending = registerMutation.isPending

  // Focus error summary khi có lỗi
  useEffect(() => {
    if (validationErrors.length > 0) {
      errorSummaryRef.current?.focus()
    }
  }, [validationErrors])

  /** Chặn đóng sheet trong lúc mutation quan trọng đang chạy. */
  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen && isPending && !success) return
    onOpenChange(nextOpen)
  }

  const handleSubmit = () => {
    // Chống double-submit
    if (submittingRef.current || isPending) return

    const errors: string[] = []
    if (isFullWithoutWaitlist) {
      setValidationErrors(['Sự kiện đã đủ chỗ và hệ thống chưa hỗ trợ danh sách chờ.'])
      return
    }
    if (!acceptedConditions) {
      errors.push('Bạn cần xác nhận thông tin người tham dự là chính xác.')
    }
    if (!acceptedRules) {
      errors.push('Bạn cần đồng ý nội quy sự kiện và quy định an toàn.')
    }
    if (errors.length > 0) {
      setValidationErrors(errors)
      return
    }
    if (!user) {
      setValidationErrors(['Không tìm thấy phiên đăng nhập. Vui lòng đăng nhập lại.'])
      return
    }

    setValidationErrors([])
    submittingRef.current = true

    registerMutation.mutate(
      {
        eventId: event.id,
        employeeId: user.employeeId,
        attendeeName: user.fullName,
        employeeCode: user.employeeId,
        department: user.department,
        emergencyContact: emergencyContact.trim() || undefined,
        note: note.trim() || undefined,
        acceptedRules: true,
      },
      {
        onSuccess: (registration) => {
          submittingRef.current = false
          setSuccess(registration)
          toast(
            isWaitlist
              ? `Đã vào danh sách chờ #${registration.queuePosition ?? ''}.`
              : 'Đăng ký sự kiện thành công!',
            { variant: 'success' },
          )
        },
        onError: () => {
          // Giữ nguyên dữ liệu form — cho phép retry
          submittingRef.current = false
        },
      },
    )
  }

  const title = success
    ? isWaitlist
      ? 'Đã vào danh sách chờ'
      : 'Đăng ký thành công'
    : isWaitlist
      ? 'Tham gia danh sách chờ'
      : 'Xác nhận đăng ký tham dự'

  const description = success
    ? undefined
    : isWaitlist
      ? 'Sự kiện đã đủ chỗ — bạn có thể giữ vị trí trong danh sách chờ.'
      : 'Kiểm tra thông tin và xác nhận để hoàn tất đăng ký.'

  return (
    <ResponsiveSheet
      open={open}
      onOpenChange={handleOpenChange}
      title={title}
      description={description}
      className={success ? 'md:max-w-xl' : undefined}
    >
      {success ? (
        <RegistrationSuccess
          registration={success}
          event={event}
          onViewTicket={() => {
            onOpenChange(false)
            void navigate(`/my-tickets/${success.ticketId}`)
          }}
          onClose={() => onOpenChange(false)}
          onAddCalendar={() => {
            toast('Đã thêm vào lịch (mô phỏng — chưa đồng bộ lịch thật).', { variant: 'info' })
          }}
        />
      ) : (
        <form
          className="flex flex-col gap-4"
          onSubmit={(submitEvent) => {
            submitEvent.preventDefault()
            handleSubmit()
          }}
        >
          {/* Tóm tắt sự kiện */}
          <div className="flex flex-col gap-2 rounded-lg border border-border bg-background p-4">
            <div className="flex items-start gap-2.5">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <Ticket aria-hidden="true" className="size-5" />
              </span>
              <div className="flex min-w-0 flex-col">
                <span className="text-sm font-bold text-navy">{event.title}</span>
                <span className="flex items-center gap-1.5 text-xs text-text-muted">
                  <Calendar aria-hidden="true" className="size-3.5 shrink-0 text-primary" />
                  {`${formatFullDate(event.startAt)} · ${formatTimeRange(event.startAt, event.endAt)}`}
                </span>
                <span className="flex items-center gap-1.5 text-xs text-text-muted">
                  <MapPin aria-hidden="true" className="size-3.5 shrink-0 text-teal" />
                  {event.locationName}
                </span>
                <span className="flex items-center gap-1.5 text-xs font-semibold text-primary-strong">
                  <Clock aria-hidden="true" className="size-3.5 shrink-0" />
                  {`Hạn đăng ký: ${formatShort(event.registrationDeadline)}`}
                </span>
                <span className="flex items-center gap-1.5 text-xs font-semibold text-teal">
                  <Users aria-hidden="true" className="size-3.5 shrink-0" />
                  {`+${event.engagementPoints} Điểm gắn kết`}
                </span>
              </div>
            </div>
          </div>

          {/* Giải thích danh sách chờ */}
          {isWaitlist && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg border border-gold/50 bg-gold/10 p-3"
            >
              <WifiOff aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
              <div className="flex flex-col">
                <span className="text-sm font-semibold text-text">Sự kiện đã đủ chỗ</span>
                <p className="text-xs text-text-muted">
                  {`Hiện có ${event.waitlistCount} người trong danh sách chờ. Bạn sẽ là người tiếp theo nếu có ai hủy.`}
                </p>
              </div>
            </div>
          )}

          {isFullWithoutWaitlist && (
            <div
              role="status"
              className="flex items-start gap-2 rounded-lg border border-gold/50 bg-gold/10 p-3"
            >
              <WifiOff aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
              <div className="flex flex-col">
                <span className="text-sm font-semibold text-text">Sự kiện đã đủ chỗ</span>
                <p className="text-xs text-text-muted">
                  Sự kiện đã đủ chỗ và hệ thống chưa hỗ trợ danh sách chờ.
                </p>
              </div>
            </div>
          )}

          {/* Thông tin nhân viên — read-only từ AuthContext */}
          <div className="flex flex-col gap-3 rounded-lg border border-border bg-background p-4">
            <span className="text-xs font-bold uppercase tracking-wide text-text-muted">
              Thông tin người tham dự
            </span>
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <Input label="Họ và tên" value={user?.fullName ?? ''} readOnly disabled />
              <Input label="Mã nhân viên" value={user?.employeeId ?? ''} readOnly disabled />
            </div>
            <Input label="Đơn vị công tác" value={user?.department ?? ''} readOnly disabled />
          </div>

          {/* Trường optional */}
          <Input
            label="Số nội bộ / liên hệ (tuỳ chọn)"
            value={emergencyContact}
            onChange={(changeEvent) => setEmergencyContact(changeEvent.target.value)}
            placeholder="VD: 8429"
            autoComplete="off"
          />
          <Textarea
            label="Ghi chú cho ban tổ chức (tuỳ chọn)"
            value={note}
            onChange={(changeEvent) => setNote(changeEvent.target.value)}
            rows={3}
            placeholder="VD: Cần hỗ trợ ăn chay, đi cùng đồng nghiệp phòng khác..."
          />

          {/* Checkbox bắt buộc */}
          <div className="flex flex-col gap-3">
            <Checkbox
              label="Xác nhận thông tin người tham dự là chính xác *"
              description="Họ tên, mã nhân viên và đơn vị được lấy từ tài khoản nội bộ."
              checked={acceptedConditions}
              onChange={(changeEvent) => setAcceptedConditions(changeEvent.target.checked)}
            />
            <Checkbox
              label="Đồng ý nội quy sự kiện và quy định an toàn *"
              description="Tuân thủ hướng dẫn của ban tổ chức tại địa điểm tổ chức."
              checked={acceptedRules}
              onChange={(changeEvent) => setAcceptedRules(changeEvent.target.checked)}
            />
          </div>

          {/* Error summary */}
          {validationErrors.length > 0 && (
            <div
              ref={errorSummaryRef}
              role="alert"
              tabIndex={-1}
              className={cn(
                'flex flex-col gap-1 rounded-lg border border-error/40 bg-error/5 p-3',
                'focus:outline-2 focus:outline-offset-2 focus:outline-error',
              )}
            >
              <span className="flex items-center gap-1.5 text-sm font-semibold text-error">
                <AlertCircle aria-hidden="true" className="size-4 shrink-0" />
                Không thể tiếp tục
              </span>
              <ul className="flex list-disc flex-col gap-0.5 pl-5 text-xs text-error">
                {validationErrors.map((error) => (
                  <li key={error}>{error}</li>
                ))}
              </ul>
            </div>
          )}

          {/* Lỗi service — giữ form, cho retry */}
          {registerMutation.isError && !isPending && (
            <div
              role="alert"
              className="flex flex-col gap-1 rounded-lg border border-error/40 bg-error/5 p-3"
            >
              <span className="text-sm font-semibold text-error">
                {isFullError ? 'Sự kiện vừa hết chỗ.' : 'Không thể xử lý đăng ký lúc này.'}
              </span>
              <span className="text-xs text-text-muted">
                {isFullError
                  ? 'Hệ thống chưa hỗ trợ danh sách chờ. Vui lòng chọn sự kiện khác.'
                  : 'Dữ liệu biểu mẫu vẫn được giữ — vui lòng thử lại.'}
              </span>
            </div>
          )}

          <div className="flex flex-col gap-2">
            <Button type="submit" loading={isPending} fullWidth className="h-12">
              {isWaitlist
                ? `Xác nhận vào danh sách chờ #${event.waitlistCount + 1}`
                : 'Xác nhận đăng ký tham dự'}
            </Button>
            <p className="text-center text-xs text-text-muted">
              Được bảo trợ bởi Công đoàn &amp; Ban Đời sống Mỹ Lan Group
            </p>
          </div>
        </form>
      )}
    </ResponsiveSheet>
  )
}

/** Ngày ngắn cho dòng hạn đăng ký. */
function formatShort(iso: string): string {
  const date = new Date(iso)
  return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit', year: 'numeric' })
}
