import { useMemo, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Check, Plus, Users, X } from 'lucide-react'
import { Navigate, useLocation } from 'react-router-dom'

import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Checkbox } from '@/components/ui/Checkbox'
import { CenteredSpinner } from '@/components/ui/CenteredSpinner'
import { useAuth } from '@/features/auth/AuthContext'
import { OnboardingStepper } from '@/features/auth/components/OnboardingStepper'
import type { OnboardingData } from '@/features/auth/auth-types'

const INTERESTS = [
  'Cầu lông & Thể thao',
  'Sách & Trà',
  'Nhiếp ảnh & Truyền thông',
  'AI & Công nghệ',
  'Chạy bộ EcoRun',
  'Ẩm thực & Bếp xanh',
  'Thiện nguyện cộng đồng',
  'Guitar & Văn nghệ',
] as const

const TIME_SLOTS = ['Sau giờ làm', 'Sáng Thứ Bảy', 'Cuối tuần', 'Giờ nghỉ trưa'] as const

const SUGGESTIONS = [
  {
    id: 'club-sach-tra',
    name: 'CLB Sách & Trà Mỹ Lan',
    description: 'Đọc sách, thảo luận và chia sẻ văn hóa đọc mỗi tháng.',
    memberCount: 128,
  },
  {
    id: 'club-cau-long',
    name: 'CLB Cầu lông Chiến Binh',
    description: 'Giao lưu cầu lông nội bộ, tập luyện sau giờ làm.',
    memberCount: 96,
  },
  {
    id: 'green-life',
    name: 'Mỹ Lan Green Life & Cứu trợ',
    description: 'Hoạt động xanh và chương trình cứu trợ cộng đồng.',
    memberCount: 212,
  },
] as const

const NOTIFICATION_OPTIONS = [
  { key: 'eventReminders', label: 'Nhắc lịch sự kiện' },
  { key: 'clubUpdates', label: 'Thông báo từ CLB' },
  { key: 'appreciationFromColleagues', label: 'Lời cảm ơn từ đồng nghiệp' },
  { key: 'syncTeamsCalendar', label: 'Nhận thông báo tin tức & cộng đồng' },
] as const satisfies ReadonlyArray<{ key: keyof OnboardingData['notifications']; label: string }>

const MIN_INTERESTS = 1
const TOTAL_STEPS = 4

function Field({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex flex-col gap-0.5 sm:flex-row sm:items-baseline sm:gap-4">
      <dt className="w-40 shrink-0 text-xs font-semibold uppercase tracking-wide text-text-muted">
        {label}
      </dt>
      <dd className="text-sm font-medium text-text">{value}</dd>
    </div>
  )
}

/**
 * Onboarding 4 bước — cùng component cho desktop và mobile.
 * Bước 1 read-only từ mock SSO; bước 2 validate tối thiểu; giữ lựa chọn khi quay lại.
 */
export function OnboardingPage() {
  const { user, isLoading, completeOnboarding } = useAuth()
  const location = useLocation()
  const intendedFrom = (location.state as { from?: string } | null)?.from

  const [step, setStep] = useState(1)
  const [interests, setInterests] = useState<string[]>([])
  const [customInterest, setCustomInterest] = useState('')
  const [timeSlots, setTimeSlots] = useState<string[]>([])
  const [showOtherTimeSlot, setShowOtherTimeSlot] = useState(false)
  const [customTimeSlot, setCustomTimeSlot] = useState('')
  const [joinedSuggestions, setJoinedSuggestions] = useState<string[]>([])
  const [notifications, setNotifications] = useState<OnboardingData['notifications']>({
    eventReminders: true,
    clubUpdates: true,
    appreciationFromColleagues: true,
    syncTeamsCalendar: false,
  })
  const [step2Error, setStep2Error] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [submitError, setSubmitError] = useState('')
  const submittingRef = useRef(false)
  const step2ErrorRef = useRef<HTMLParagraphElement>(null)
  const submitErrorRef = useRef<HTMLParagraphElement>(null)

  const step2Summary = useMemo(() => {
    const parts: string[] = []
    if (interests.length < MIN_INTERESTS) {
      parts.push(`Chọn ít nhất ${MIN_INTERESTS} sở thích (bạn đã chọn ${interests.length}).`)
    }
    if (timeSlots.length === 0) {
      parts.push('Chọn ít nhất một khung giờ.')
    }
    return parts.join(' ')
  }, [interests.length, timeSlots.length])

  if (isLoading) return <CenteredSpinner />

  // Đã hoàn tất onboarding rồi → về route dự định
  if (user?.completedOnboarding) {
    return <Navigate to={intendedFrom ?? '/'} replace />
  }

  // Chưa đăng nhập → guard ngoài lo, nhưng phòng hờ
  if (!user) return <Navigate to="/login" replace />

  const toggle = (list: string[], value: string): string[] =>
    list.includes(value) ? list.filter((item) => item !== value) : [...list, value]

  const addCustomInterest = () => {
    const trimmed = customInterest.trim()
    if (!trimmed) return
    setInterests((current) => (current.includes(trimmed) ? current : [...current, trimmed]))
    setCustomInterest('')
  }

  const addCustomTimeSlot = () => {
    const trimmed = customTimeSlot.trim()
    if (!trimmed) return
    setTimeSlots((current) => (current.includes(trimmed) ? current : [...current, trimmed]))
    setCustomTimeSlot('')
  }

  const customInterestsList = interests.filter(
    (item) => !(INTERESTS as readonly string[]).includes(item),
  )
  const customTimeSlotsList = timeSlots.filter(
    (item) => !(TIME_SLOTS as readonly string[]).includes(item),
  )

  const goNext = () => {
    if (step === 2) {
      if (step2Summary) {
        setStep2Error(step2Summary)
        // Focus tới vùng lỗi
        requestAnimationFrame(() => step2ErrorRef.current?.focus())
        return
      }
      setStep2Error('')
    }
    setStep((current) => Math.min(current + 1, TOTAL_STEPS))
  }

  const goBack = () => setStep((current) => Math.max(current - 1, 1))

  /**
   * Submit chung cho "Hoàn tất" (bước 4) và "Bỏ qua thiết lập".
   * Guard bằng ref để chặn double-submit đồng bộ (state async).
   */
  const submitOnboarding = async () => {
    if (submittingRef.current) return
    submittingRef.current = true
    setSubmitting(true)
    setSubmitError('')
    try {
      await completeOnboarding({
        interests,
        timeSlots,
        communitySuggestions: joinedSuggestions,
        notifications,
      })
      // Thành công → session cập nhật → render lại navigate về route dự định.
    } catch (error) {
      // Giữ user tại bước hiện tại, giữ nguyên lựa chọn, cho phép thử lại.
      setSubmitError(
        error instanceof Error && error.message
          ? error.message
          : 'Không thể lưu cài đặt onboarding. Vui lòng thử lại.',
      )
      submittingRef.current = false
      setSubmitting(false)
      requestAnimationFrame(() => submitErrorRef.current?.focus())
    }
  }

  const handleFinish = (event: FormEvent) => {
    event.preventDefault()
    void submitOnboarding()
  }

  return (
    <div className="mx-auto w-full max-w-4xl px-4 py-8 sm:px-8">
      {/* Header trên card: nhãn bước + stepper/progress */}
      <div className="mb-6 flex flex-col gap-4 rounded-lg border border-border bg-surface p-4 shadow-card sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-col gap-1">
            <span className="inline-flex w-fit items-center gap-1.5 rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold uppercase tracking-wider text-primary-strong">
              Bắt đầu trải nghiệm
            </span>
            <p className="text-sm font-semibold text-text">
              Bước {step} / {TOTAL_STEPS}:{' '}
              {
                [
                  '',
                  'Xác nhận hồ sơ',
                  'Sở thích & Thời gian',
                  'Gợi ý cộng đồng',
                  'Thông báo & Hoàn tất',
                ][step]
              }
            </p>
            <p className="text-xs text-text-muted">Ước tính hoàn tất trong 1 phút</p>
          </div>
          {/* Bỏ qua thiết lập — dùng chung submit, lưu lựa chọn hiện tại/default */}
          <Button
            variant="ghost"
            size="sm"
            loading={submitting}
            onClick={() => {
              void submitOnboarding()
            }}
          >
            Bỏ qua thiết lập
            {!submitting && <ArrowRight aria-hidden="true" className="size-4" />}
          </Button>
        </div>

        {/* Lỗi khi hoàn tất/bỏ qua — hiển thị mọi bước, focus tới đây khi lỗi */}
        {submitError && (
          <p
            ref={submitErrorRef}
            role="alert"
            tabIndex={-1}
            className="rounded-md border border-error/40 bg-error/5 px-4 py-3 text-sm font-medium text-error focus:outline-none"
          >
            {submitError}
          </p>
        )}

        {/* Desktop: stepper ngang / Mobile: progress bar */}
        <OnboardingStepper currentStep={step} totalSteps={TOTAL_STEPS} />
      </div>

      {/* Nội dung card */}
      <Card className="p-6 sm:p-8 md:p-10">
        <form onSubmit={handleFinish}>
          {/* ===== BƯỚC 1: Xác nhận hồ sơ ===== */}
          {step === 1 && (
            <section aria-labelledby="step-1-heading" className="flex flex-col gap-6">
              <div>
                <span className="inline-flex items-center gap-1.5 rounded-full bg-background px-3 py-1 text-xs font-semibold text-text">
                  <Users aria-hidden="true" className="size-3.5 text-primary" />
                  Gia đình công nghệ &amp; kết nối Mỹ Lan
                </span>
                <h1
                  id="step-1-heading"
                  className="mt-3 font-heading text-2xl font-bold text-text sm:text-[28px]"
                >
                  Chào mừng bạn đến với Mỹ Lan Connect!
                </h1>
                <p className="mt-2 text-sm text-text-muted">
                  Hãy xác nhận thông tin hồ sơ do SSO cung cấp trước khi tùy chỉnh trải nghiệm của
                  bạn.
                </p>
              </div>

              <dl className="flex flex-col gap-3 rounded-md border border-border bg-background p-4 sm:p-5">
                <Field label="Họ và tên" value={user.fullName} />
                <Field label="Mã nhân viên" value={user.employeeId} />
                <Field label="Chức danh" value={user.jobTitle} />
                <Field label="Đơn vị" value={user.department} />
                <Field label="Địa điểm" value={user.site} />
              </dl>

              <div className="flex justify-end">
                <Button type="button" onClick={goNext}>
                  Xác nhận &amp; Tiếp tục
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Button>
              </div>
            </section>
          )}

          {/* ===== BƯỚC 2: Sở thích & thời gian ===== */}
          {step === 2 && (
            <section aria-labelledby="step-2-heading" className="flex flex-col gap-6">
              <div>
                <h1 id="step-2-heading" className="font-heading text-2xl font-bold text-text">
                  Sở thích &amp; thời gian sinh hoạt
                </h1>
                <p className="mt-1.5 text-sm text-text-muted">
                  Chọn ít nhất {MIN_INTERESTS} sở thích và một khung giờ. Bạn có thể thay đổi sau
                  trong hồ sơ.
                </p>
              </div>

              {/* Tóm tắt lỗi — focusable, bằng text không chỉ màu */}
              {step2Error && (
                <p
                  ref={step2ErrorRef}
                  role="alert"
                  tabIndex={-1}
                  className="rounded-md border border-error/40 bg-error/5 px-4 py-3 text-sm font-medium text-error"
                >
                  {step2Error}
                </p>
              )}

              <fieldset className="flex flex-col gap-3">
                <legend className="mb-1 text-sm font-semibold text-text">
                  Sở thích <span className="text-error" aria-hidden="true">*</span>{' '}
                  <span className="font-normal text-text-muted">
                    ({interests.length}/{MIN_INTERESTS} tối thiểu)
                  </span>
                </legend>
                <div className="flex flex-wrap gap-2">
                  {INTERESTS.map((interest) => {
                    const selected = interests.includes(interest)
                    return (
                      <button
                        key={interest}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setInterests((current) => toggle(current, interest))}
                        className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                          selected
                            ? 'border-primary bg-primary/10 text-primary-strong'
                            : 'border-border bg-surface text-text hover:bg-background'
                        }`}
                      >
                        {selected && <Check aria-hidden="true" className="size-4" />}
                        {interest}
                      </button>
                    )
                  })}
                  {customInterestsList.map((interest) => (
                    <button
                      key={interest}
                      type="button"
                      aria-pressed="true"
                      onClick={() => setInterests((current) => toggle(current, interest))}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-primary bg-primary/10 px-4 text-sm font-semibold text-primary-strong transition-colors hover:bg-primary/20"
                    >
                      <Check aria-hidden="true" className="size-4" />
                      {interest}
                      <X aria-hidden="true" className="ml-0.5 size-3.5 opacity-70" />
                    </button>
                  ))}
                </div>
                <div className="mt-1 flex max-w-md items-center gap-2">
                  <input
                    type="text"
                    value={customInterest}
                    maxLength={60}
                    onChange={(event) => setCustomInterest(event.target.value)}
                    onKeyDown={(event) => {
                      if (event.key === 'Enter') {
                        event.preventDefault()
                        addCustomInterest()
                      }
                    }}
                    placeholder="Ghi thêm sở thích khác (VD: Bóng đá, Cờ vua, Du lịch…)"
                    className="h-10 min-w-0 flex-1 rounded-full border border-border bg-background px-4 text-sm text-text outline-none focus:border-primary"
                  />
                  <Button
                    type="button"
                    size="sm"
                    variant="secondary"
                    disabled={!customInterest.trim()}
                    onClick={addCustomInterest}
                  >
                    <Plus aria-hidden="true" className="size-4" />
                    Thêm
                  </Button>
                </div>
              </fieldset>

              <fieldset className="flex flex-col gap-3">
                <legend className="mb-1 text-sm font-semibold text-text">
                  Khung giờ tham gia <span className="text-error" aria-hidden="true">*</span>
                </legend>
                <div className="flex flex-wrap gap-2">
                  {TIME_SLOTS.map((slot) => {
                    const selected = timeSlots.includes(slot)
                    return (
                      <button
                        key={slot}
                        type="button"
                        aria-pressed={selected}
                        onClick={() => setTimeSlots((current) => toggle(current, slot))}
                        className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border px-4 text-sm font-semibold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary ${
                          selected
                            ? 'border-teal bg-teal/10 text-teal'
                            : 'border-border bg-surface text-text hover:bg-background'
                        }`}
                      >
                        {selected && <Check aria-hidden="true" className="size-4" />}
                        {slot}
                      </button>
                    )
                  })}
                  {customTimeSlotsList.map((slot) => (
                    <button
                      key={slot}
                      type="button"
                      aria-pressed="true"
                      onClick={() => setTimeSlots((current) => toggle(current, slot))}
                      className="inline-flex min-h-11 items-center gap-1.5 rounded-full border border-teal bg-teal/10 px-4 text-sm font-semibold text-teal transition-colors hover:bg-teal/20"
                    >
                      <Check aria-hidden="true" className="size-4" />
                      {slot}
                      <X aria-hidden="true" className="ml-0.5 size-3.5 opacity-70" />
                    </button>
                  ))}
                  <button
                    type="button"
                    aria-pressed={showOtherTimeSlot}
                    onClick={() => setShowOtherTimeSlot((prev) => !prev)}
                    className={`inline-flex min-h-11 items-center gap-1.5 rounded-full border border-dashed px-4 text-sm font-semibold transition-colors ${
                      showOtherTimeSlot
                        ? 'border-teal bg-teal/10 text-teal'
                        : 'border-border bg-surface text-text-muted hover:border-teal/50 hover:text-navy'
                    }`}
                  >
                    <Plus aria-hidden="true" className="size-4" />
                    Khác
                  </button>
                </div>
                {showOtherTimeSlot && (
                  <div className="mt-1 flex max-w-md items-center gap-2">
                    <input
                      type="text"
                      autoFocus
                      value={customTimeSlot}
                      maxLength={60}
                      onChange={(event) => setCustomTimeSlot(event.target.value)}
                      onKeyDown={(event) => {
                        if (event.key === 'Enter') {
                          event.preventDefault()
                          addCustomTimeSlot()
                        }
                      }}
                      placeholder="Nhập khung giờ khác (VD: Sáng sớm 5h30, Linh hoạt theo ca…)"
                      className="h-10 min-w-0 flex-1 rounded-full border border-border bg-background px-4 text-sm text-text outline-none focus:border-teal"
                    />
                    <Button
                      type="button"
                      size="sm"
                      variant="secondary"
                      disabled={!customTimeSlot.trim()}
                      onClick={addCustomTimeSlot}
                    >
                      <Plus aria-hidden="true" className="size-4" />
                      Thêm
                    </Button>
                  </div>
                )}
              </fieldset>

              <div className="flex items-center justify-between gap-3">
                <Button type="button" variant="ghost" onClick={goBack}>
                  <ArrowLeft aria-hidden="true" className="size-4" />
                  Quay lại
                </Button>
                <Button type="button" onClick={goNext}>
                  Tiếp tục
                  <ArrowRight aria-hidden="true" className="size-4" />
                </Button>
              </div>
            </section>
          )}

          {/* ===== BƯỚC 3: Gợi ý cộng đồng ===== */}
          {step === 3 && (
            <section aria-labelledby="step-3-heading" className="flex flex-col gap-6">
              <div>
                <h1 id="step-3-heading" className="font-heading text-2xl font-bold text-text">
                  Gợi ý cộng đồng dành cho bạn
                </h1>
                <p className="mt-1.5 text-sm text-text-muted">
                  Dựa trên sở thích bạn vừa chọn. Đây chỉ là lựa chọn onboarding — bạn có thể bỏ
                  qua.
                </p>
              </div>

              <ul className="flex flex-col gap-3">
                {SUGGESTIONS.map((club) => {
                  const joined = joinedSuggestions.includes(club.id)
                  return (
                    <li
                      key={club.id}
                      className="flex flex-col gap-3 rounded-md border border-border bg-background p-4 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="flex flex-col gap-0.5">
                        <span className="text-sm font-semibold text-text">{club.name}</span>
                        <span className="text-xs text-text-muted">{club.description}</span>
                        <span className="text-xs font-medium text-teal">
                          {club.memberCount} thành viên
                        </span>
                      </div>
                      <Button
                        type="button"
                        size="sm"
                        variant={joined ? 'secondary' : 'primary'}
                        aria-pressed={joined}
                        onClick={() => setJoinedSuggestions((current) => toggle(current, club.id))}
                      >
                        {joined ? 'Đã chọn tham gia' : 'Tham gia'}
                      </Button>
                    </li>
                  )
                })}
              </ul>

              <div className="flex items-center justify-between gap-3">
                <Button type="button" variant="ghost" onClick={goBack}>
                  <ArrowLeft aria-hidden="true" className="size-4" />
                  Quay lại
                </Button>
                <div className="flex items-center gap-2">
                  <Button
                    type="button"
                    variant="ghost"
                    onClick={() => {
                      setJoinedSuggestions([])
                      goNext()
                    }}
                  >
                    Bỏ qua
                  </Button>
                  <Button type="button" onClick={goNext}>
                    Tiếp tục
                    <ArrowRight aria-hidden="true" className="size-4" />
                  </Button>
                </div>
              </div>
            </section>
          )}

          {/* ===== BƯỚC 4: Thông báo & hoàn tất ===== */}
          {step === 4 && (
            <section aria-labelledby="step-4-heading" className="flex flex-col gap-6">
              <div>
                <h1 id="step-4-heading" className="font-heading text-2xl font-bold text-text">
                  Thông báo &amp; hoàn tất
                </h1>
                <p className="mt-1.5 text-sm text-text-muted">
                  Chọn loại thông báo bạn muốn nhận. Bạn có thể đổi bất kỳ lúc nào trong hồ sơ.
                </p>
              </div>

              <div className="flex flex-col gap-4 rounded-md border border-border bg-background p-4 sm:p-5">
                {NOTIFICATION_OPTIONS.map((option) => (
                  <Checkbox
                    key={option.key}
                    label={option.label}
                    checked={notifications[option.key]}
                    onChange={(event) =>
                      setNotifications((current) => ({
                        ...current,
                        [option.key]: event.target.checked,
                      }))
                    }
                  />
                ))}
              </div>

              <div className="flex items-center justify-between gap-3">
                <Button type="button" variant="ghost" onClick={goBack}>
                  <ArrowLeft aria-hidden="true" className="size-4" />
                  Quay lại
                </Button>
                <Button type="submit" size="lg" loading={submitting}>
                  Hoàn tất &amp; Khám phá Mỹ Lan Connect
                </Button>
              </div>
            </section>
          )}
        </form>
      </Card>
    </div>
  )
}
