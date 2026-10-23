import { useEffect, useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ArrowRight, Pin, ShieldCheck } from 'lucide-react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'

import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Spinner } from '@/components/ui/Spinner'
import {
  apiMicrosoftSsoConfigured,
  isMicrosoftSsoEnabled,
  microsoftSsoStartUrl,
} from '@/features/auth/api-auth-service'
import { HelpdeskInfo } from '@/features/auth/components/HelpdeskInfo'
import { NetworkStatus } from '@/features/auth/components/NetworkStatus'
import { useAuth } from '@/features/auth/AuthContext'
import { isApiMode } from '@/lib/api-client'

type OtpStep = 'employee-id' | 'otp'

const SSO_ERRORS: Record<string, string> = {
  not_configured: 'Microsoft 365 SSO chưa được cấu hình trên máy chủ.',
  account_not_linked: 'Tài khoản Microsoft chưa được liên kết với hồ sơ nhân viên Mỹ Lan.',
  invalid_state: 'Phiên đăng nhập SSO không hợp lệ. Vui lòng thử lại.',
  failed: 'Không thể hoàn tất đăng nhập Microsoft. Vui lòng thử lại.',
}

/** Logo Microsoft 4 ô màu — SVG nội bộ, không tải ngoài. */
function MicrosoftEmblem() {
  return (
    <svg aria-hidden="true" className="size-5" viewBox="0 0 21 21" fill="none">
      <rect fill="#f25022" height="9" width="9" x="1" y="1" />
      <rect fill="#f7ba00" height="9" width="9" x="11" y="1" />
      <rect fill="#00a4ef" height="9" width="9" x="1" y="11" />
      <rect fill="#0364b2" height="9" width="9" x="11" y="11" />
    </svg>
  )
}

function BrandBlock() {
  return (
    <div className="flex items-center gap-3">
      <span className="flex size-12 items-center justify-center rounded-md border border-border bg-surface p-1.5 shadow-card">
        <img
          src="/assets/brand/logo-mark.webp"
          alt=""
          aria-hidden="true"
          className="size-full object-contain"
        />
      </span>
      <span className="flex flex-col leading-tight">
        <span className="flex items-center gap-1.5">
          <span className="font-heading text-lg font-semibold text-navy">MỸ LAN</span>
          <span className="font-heading text-lg font-bold tracking-wider text-primary">
            CONNECT
          </span>
        </span>
        <span className="text-xs text-text-muted">Không gian Văn hóa &amp; Kết nối Nhân viên</span>
      </span>
    </div>
  )
}

/**
 * Trang đăng nhập — cùng component cho desktop (2 cột) và mobile (1 cột).
 * SSO Microsoft và OTP đều là mock, không gọi dịch vụ thật.
 */
export function LoginPage() {
  const {
    isAuthenticated,
    isLoading,
    user,
    loginWithMicrosoftMock,
    loginWithMicrosoftSso,
    requestOtp,
    verifyOtp,
  } = useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const intendedFrom = (location.state as { from?: string } | null)?.from
  const ssoCode = new URLSearchParams(location.search).get('sso_code')
  const ssoStatus = new URLSearchParams(location.search).get('sso')
  const ssoExchangeStarted = useRef(false)

  const [ssoLoading, setSsoLoading] = useState(Boolean(ssoCode))
  const [otpPanelOpen, setOtpPanelOpen] = useState(false)
  const [otpStep, setOtpStep] = useState<OtpStep>('employee-id')
  const [employeeId, setEmployeeId] = useState('')
  const [otp, setOtp] = useState('')
  const [otpRequestLoading, setOtpRequestLoading] = useState(false)
  const [otpVerifyLoading, setOtpVerifyLoading] = useState(false)
  const [error, setError] = useState(() => (ssoStatus ? (SSO_ERRORS[ssoStatus] ?? '') : ''))
  const otpInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (!ssoCode || ssoExchangeStarted.current) return
    ssoExchangeStarted.current = true
    let active = true
    loginWithMicrosoftSso(ssoCode)
      .then((loggedUser) => {
        if (!active) return
        void navigate(loggedUser.completedOnboarding ? (intendedFrom ?? '/') : '/onboarding', {
          replace: true,
          ...(loggedUser.completedOnboarding || !intendedFrom
            ? {}
            : { state: { from: intendedFrom } }),
        })
      })
      .catch(() => {
        if (!active) return
        setError('Không thể hoàn tất đăng nhập Microsoft. Vui lòng thử lại.')
        setSsoLoading(false)
      })
    return () => {
      active = false
    }
  }, [ssoCode, loginWithMicrosoftSso, navigate, intendedFrom])

  // Đã đăng nhập → không ở lại /login (giữ route dự định khi chuyển sang onboarding)
  if (!isLoading && isAuthenticated) {
    if (user && !user.completedOnboarding) {
      return (
        <Navigate
          to="/onboarding"
          replace
          state={intendedFrom ? { from: intendedFrom } : undefined}
        />
      )
    }
    return <Navigate to={intendedFrom ?? '/'} replace />
  }

  const resolveAfterLogin = (completedOnboarding: boolean) => {
    if (!completedOnboarding) {
      void navigate('/onboarding', {
        replace: true,
        state: intendedFrom ? { from: intendedFrom } : undefined,
      })
      return
    }
    void navigate(intendedFrom ?? '/', { replace: true })
  }

  const handleSso = async () => {
    setError('')
    setSsoLoading(true)
    if (isApiMode() && import.meta.env.PROD && !isMicrosoftSsoEnabled()) {
      setError(SSO_ERRORS.not_configured)
      setSsoLoading(false)
      return
    }
    if (isApiMode() && isMicrosoftSsoEnabled()) {
      try {
        const configured = await apiMicrosoftSsoConfigured()
        if (!configured) {
          setError(SSO_ERRORS.not_configured)
          setSsoLoading(false)
          return
        }
        window.location.assign(microsoftSsoStartUrl())
      } catch {
        setError('Không thể kết nối tới dịch vụ đăng nhập. Vui lòng thử lại.')
        setSsoLoading(false)
      }
      return
    }
    try {
      const loggedUser = await loginWithMicrosoftMock()
      resolveAfterLogin(loggedUser.completedOnboarding)
    } catch {
      setError('Không thể kết nối tới dịch vụ đăng nhập. Vui lòng thử lại.')
      setSsoLoading(false)
    }
  }

  const handleRequestOtp = (event: FormEvent) => {
    void submitOtpRequest(event)
  }

  const handleVerifyOtp = (event: FormEvent) => {
    void submitOtpVerify(event)
  }

  const submitOtpRequest = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setOtpRequestLoading(true)
    try {
      await requestOtp(employeeId)
      setOtpStep('otp')
      // Focus input OTP sau khi bước đổi (không auto-focus lúc mở trang)
      requestAnimationFrame(() => otpInputRef.current?.focus())
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Không thể gửi mã OTP.')
    } finally {
      setOtpRequestLoading(false)
    }
  }

  const submitOtpVerify = async (event: FormEvent) => {
    event.preventDefault()
    setError('')
    setOtpVerifyLoading(true)
    try {
      const loggedUser = await verifyOtp(employeeId, otp)
      // Không log OTP ra console
      resolveAfterLogin(loggedUser.completedOnboarding)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Mã OTP không đúng.')
      setOtpVerifyLoading(false)
    }
  }

  const handleBackToEmployeeId = () => {
    setOtpStep('employee-id')
    setOtp('')
    setError('')
    // Giữ panel OTP mở để người dùng sửa mã nhân viên
    setOtpPanelOpen(true)
  }

  const errorId = 'login-error'

  const loginCard = (
    <div className="flex w-full flex-col justify-between rounded-xl border border-border bg-surface p-6 shadow-card sm:p-8 lg:p-10">
      <div>
        <BrandBlock />

        <div className="mt-6 border-t border-border pt-6">
          <p className="text-xs font-semibold uppercase tracking-widest text-primary">
            Cổng đăng nhập một điểm đến
          </p>
          <h1 className="mt-1 font-heading text-2xl font-semibold leading-tight text-text sm:text-[26px]">
            Chào mừng bạn về với ngôi nhà chung
          </h1>
          <p className="mt-2 text-sm text-text-muted">
            Vui lòng xác thực tài khoản để truy cập mạng xã hội nội bộ, cổng đào tạo và tiện ích làm
            việc số.
          </p>
          <div className="mt-4">
            <NetworkStatus />
          </div>
        </div>

        {/* SSO Microsoft — hành động chính */}
        <div className="mt-6 space-y-4">
          <Button
            fullWidth
            size="lg"
            onClick={() => {
              void handleSso()
            }}
            loading={ssoLoading}
            aria-describedby={error ? errorId : undefined}
            className="h-auto justify-between gap-3 px-4 py-3"
          >
            <span className="flex min-w-0 items-center gap-3">
              <span className="flex size-9 shrink-0 items-center justify-center rounded-sm bg-surface/20">
                <MicrosoftEmblem />
              </span>
              <span className="flex min-w-0 flex-col items-start leading-tight">
                <span className="text-sm sm:text-base">Tài khoản Tập đoàn Mỹ Lan</span>
                <span className="text-xs font-normal opacity-90">
                  Đăng nhập SSO / Microsoft 365
                </span>
              </span>
            </span>
            {!ssoLoading && <ArrowRight aria-hidden="true" className="size-5" />}
          </Button>

          <div className="relative py-1 text-center">
            <span
              aria-hidden="true"
              className="absolute inset-x-0 top-1/2 border-t border-border"
            />
            <span className="relative bg-surface px-3 text-xs font-semibold uppercase tracking-wide text-text-muted">
              Hoặc phương thức khác
            </span>
          </div>

          {/* OTP mock */}
          {!otpPanelOpen && otpStep === 'employee-id' ? (
            <Button
              type="button"
              variant="secondary"
              fullWidth
              onClick={() => {
                setOtpPanelOpen(true)
              }}
            >
              <Pin aria-hidden="true" className="size-4" />
              Đăng nhập bằng Mã nhân viên &amp; OTP SMS
            </Button>
          ) : null}

          {otpStep === 'employee-id' && otpPanelOpen && (
            <form
              onSubmit={handleRequestOtp}
              className="space-y-3 rounded-md border border-border bg-background p-4"
            >
              <Input
                label="Mã số nhân viên (MLG-ID)"
                name="employeeId"
                placeholder="VD: ML-2022-084"
                autoComplete="username"
                value={employeeId}
                onChange={(event) => setEmployeeId(event.target.value)}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : undefined}
                required
              />
              <Button
                type="submit"
                variant="primary"
                fullWidth
                loading={otpRequestLoading}
                disabled={!employeeId.trim()}
              >
                Gửi mã OTP
              </Button>
            </form>
          )}

          {otpStep === 'otp' && (
            <form onSubmit={handleVerifyOtp} className="space-y-3">
              <div className="flex items-center justify-between">
                <label htmlFor="otp-input" className="text-sm font-semibold text-text">
                  Mã OTP gồm 6 số
                </label>
                <button
                  type="button"
                  onClick={handleBackToEmployeeId}
                  className="inline-flex min-h-11 items-center gap-1 text-sm font-semibold text-navy hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                >
                  <ArrowLeft aria-hidden="true" className="size-4" />
                  Quay lại
                </button>
              </div>
              <input
                id="otp-input"
                ref={otpInputRef}
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                pattern="\d{6}"
                placeholder="Nhập mã 6 số"
                value={otp}
                onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                aria-invalid={error ? true : undefined}
                aria-describedby={error ? errorId : 'otp-hint'}
                className="h-12 w-full rounded-sm border-[1.5px] border-border bg-surface px-3.5 text-base tracking-[0.3em] text-text focus-visible:outline-2 focus-visible:outline-primary disabled:bg-disabled-background"
                disabled={otpVerifyLoading}
                required
              />
              <p id="otp-hint" className="text-xs text-text-muted">
                Mã dùng một lần, hiệu lực 5 phút. Bản mock: <strong>202626</strong>.
              </p>
              <Button
                type="submit"
                variant="primary"
                fullWidth
                loading={otpVerifyLoading}
                disabled={otp.length !== 6}
              >
                Xác thực &amp; Vào không gian
              </Button>
            </form>
          )}

          {error && (
            <p id={errorId} role="alert" className="text-sm font-medium text-error">
              {error}
            </p>
          )}
        </div>

        {/* Bảo mật */}
        <div className="mt-6 flex items-start gap-3 rounded-md border border-border bg-background p-3.5">
          <ShieldCheck aria-hidden="true" className="mt-0.5 size-5 shrink-0 text-teal" />
          <p className="text-xs leading-relaxed text-text-muted">
            Hệ thống nội bộ bảo mật theo tiêu chuẩn{' '}
            <strong className="text-text">ISO/IEC 27001:2022</strong> của Tập đoàn Mỹ Lan. Bằng việc
            đăng nhập, bạn đồng ý tuân thủ Chính sách Bảo mật Dữ liệu Nội bộ.
          </p>
        </div>
      </div>

      <HelpdeskInfo />
    </div>
  )

  return (
    <div className="flex flex-1 flex-col lg:grid lg:grid-cols-12">
      {/* Hero — chỉ desktop, theo screen.png */}
      <div className="relative hidden lg:col-span-7 lg:block">
        <img
          src="/assets/brand/login-hero.webp"
          alt="Không gian làm việc năng động của nhân viên Mỹ Lan Group"
          className="absolute inset-0 size-full object-cover"
        />
        {/* Overlay nhẹ để nội dung đọc rõ */}
        <div aria-hidden="true" className="absolute inset-0 bg-navy/35" />
        <div className="absolute inset-0 flex flex-col justify-end p-12">
          <p className="max-w-xl font-heading text-3xl font-bold leading-snug text-white">
            Gắn kết nhân viên — Kết nối cộng đồng Mỹ Lan
          </p>
          <p className="mt-2 max-w-lg text-sm text-white/85">
            Sự kiện nội bộ, câu lạc bộ văn hóa và lời cảm ơn đồng nghiệp ở cùng một nơi.
          </p>
        </div>
      </div>

      {/* Login card */}
      <div className="flex flex-1 items-center justify-center px-4 py-8 sm:px-8 lg:col-span-5 lg:py-12">
        <div className="w-full max-w-xl lg:max-w-lg">
          {loginCard}
          {isLoading && (
            <div className="mt-4 flex items-center justify-center gap-2 text-sm text-text-muted">
              <Spinner size="sm" label="Đang kiểm tra phiên" />
              Đang kiểm tra phiên đăng nhập…
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
