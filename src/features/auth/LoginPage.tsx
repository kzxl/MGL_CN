import { useRef, useState, type FormEvent } from 'react'
import { ArrowLeft, ShieldCheck } from 'lucide-react'
import { Navigate, useLocation, useNavigate } from 'react-router-dom'

import { Button } from '@/components/ui/Button'
import { Input } from '@/components/ui/Input'
import { Spinner } from '@/components/ui/Spinner'
import { HelpdeskInfo } from '@/features/auth/components/HelpdeskInfo'
import { useAuth } from '@/features/auth/AuthContext'
import {
  loadRememberedEmployeeCode,
  savePasswordWithBrowser,
  saveRememberedEmployeeCode,
} from '@/features/auth/remembered-login'
import { isApiMode } from '@/lib/api-client'

function BrandBlock() {
  return (
    <div className="flex items-center gap-3">
      <span className="flex size-11 items-center justify-center rounded-md border border-border bg-surface p-1.5 shadow-card">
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
 * Trang đăng nhập nội bộ — chỉ dùng mã nhân viên + mật khẩu MLG.
 * Nếu tài khoản MLG bật 2FA, form chuyển sang bước nhập mã 6 số.
 */
export function LoginPage() {
  const { isAuthenticated, isLoading, user, loginWithInternalAccount, verifyInternalTwoFactor } =
    useAuth()
  const navigate = useNavigate()
  const location = useLocation()
  const intendedFrom = (location.state as { from?: string } | null)?.from
  const internalLoginEnabled = isApiMode()

  const [internalEmployeeCode, setInternalEmployeeCode] = useState(() =>
    loadRememberedEmployeeCode(),
  )
  const [internalPassword, setInternalPassword] = useState('')
  const [rememberLogin, setRememberLogin] = useState(() => Boolean(loadRememberedEmployeeCode()))
  const [internalStep, setInternalStep] = useState<'credentials' | 'two-factor'>('credentials')
  const [twoFactorCode, setTwoFactorCode] = useState('')
  const [twoFactorEmployeeCode, setTwoFactorEmployeeCode] = useState('')
  const [twoFactorMessage, setTwoFactorMessage] = useState('')
  const [internalLoading, setInternalLoading] = useState(false)
  const [twoFactorLoading, setTwoFactorLoading] = useState(false)
  const [internalError, setInternalError] = useState('')
  const twoFactorInputRef = useRef<HTMLInputElement>(null)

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

  const rememberLoginAfterSuccess = (employeeCode: string, password: string) => {
    if (!rememberLogin) {
      saveRememberedEmployeeCode(null)
      return
    }
    const normalizedCode = employeeCode.trim().toUpperCase()
    saveRememberedEmployeeCode(normalizedCode)
    void savePasswordWithBrowser(normalizedCode, password)
  }

  const submitInternalLogin = async () => {
    setInternalError('')
    if (!internalEmployeeCode.trim() || !internalPassword) {
      setInternalError('Vui lòng nhập mã nhân viên và mật khẩu.')
      return
    }
    setInternalLoading(true)
    try {
      const outcome = await loginWithInternalAccount(internalEmployeeCode, internalPassword)
      if (outcome.kind === 'two-factor') {
        setTwoFactorEmployeeCode(outcome.employeeCode)
        setTwoFactorMessage(
          outcome.message ??
            'Tài khoản đã bật xác thực 2 lớp. Vui lòng nhập mã 6 số từ ứng dụng xác thực.',
        )
        setTwoFactorCode('')
        setInternalStep('two-factor')
        requestAnimationFrame(() => twoFactorInputRef.current?.focus())
        return
      }
      rememberLoginAfterSuccess(outcome.user.employeeId, internalPassword)
      resolveAfterLogin(outcome.user.completedOnboarding)
    } catch (caught) {
      setInternalError(
        caught instanceof Error ? caught.message : 'Đăng nhập không thành công. Vui lòng thử lại.',
      )
    } finally {
      setInternalLoading(false)
    }
  }

  const submitInternalTwoFactor = async () => {
    setInternalError('')
    if (twoFactorCode.length !== 6) {
      setInternalError('Mã xác thực phải gồm 6 chữ số.')
      return
    }
    setTwoFactorLoading(true)
    try {
      const loggedUser = await verifyInternalTwoFactor(
        twoFactorEmployeeCode || internalEmployeeCode,
        internalPassword,
        twoFactorCode,
      )
      rememberLoginAfterSuccess(loggedUser.employeeId, internalPassword)
      resolveAfterLogin(loggedUser.completedOnboarding)
    } catch (caught) {
      setInternalError(caught instanceof Error ? caught.message : 'Mã xác thực không chính xác.')
      setTwoFactorLoading(false)
    }
  }

  const handleInternalSubmit = (event: FormEvent) => {
    event.preventDefault()
    if (internalStep === 'two-factor') void submitInternalTwoFactor()
    else void submitInternalLogin()
  }

  const handleBackToCredentials = () => {
    setInternalStep('credentials')
    setTwoFactorCode('')
    setInternalError('')
  }

  const loginCard = (
    <div className="flex max-h-[calc(100dvh-9rem)] w-full flex-col overflow-y-auto rounded-xl border border-border bg-surface p-5 shadow-card [scrollbar-width:thin]">
      <BrandBlock />

      <div className="mt-3 border-t border-border pt-3">
        <p className="text-[11px] font-semibold uppercase tracking-[0.18em] text-primary">
          Cổng đăng nhập một điểm đến
        </p>
        <h1 className="mt-1 font-heading text-2xl font-semibold leading-tight text-text sm:text-[26px]">
          Chào mừng bạn về với ngôi nhà chung
        </h1>
        <p className="mt-1.5 text-sm text-text-muted">
          Vui lòng xác thực tài khoản để truy cập mạng xã hội nội bộ, cổng đào tạo và tiện ích làm
          việc số.
        </p>
      </div>

      {internalLoginEnabled ? (
        <form onSubmit={handleInternalSubmit} className="mt-4 space-y-2.5">
          {internalStep === 'credentials' ? (
            <>
              <Input
                label="Mã nhân viên"
                name="internalEmployeeCode"
                placeholder="VD: MLG00001"
                autoComplete="username"
                autoCapitalize="characters"
                value={internalEmployeeCode}
                onChange={(event) => setInternalEmployeeCode(event.target.value)}
                aria-invalid={internalError ? true : undefined}
                aria-describedby={internalError ? 'login-internal-error' : undefined}
                className="h-10"
                required
              />
              <Input
                label="Mật khẩu"
                name="internalPassword"
                type="password"
                autoComplete="current-password"
                placeholder="Nhập mật khẩu nội bộ"
                value={internalPassword}
                onChange={(event) => setInternalPassword(event.target.value)}
                aria-invalid={internalError ? true : undefined}
                aria-describedby={internalError ? 'login-internal-error' : undefined}
                className="h-10"
                required
              />
              <label
                className="flex cursor-pointer items-center gap-2 py-0.5 text-sm text-text-muted"
                title="Lưu mã nhân viên trên thiết bị này và nhờ trình duyệt lưu mật khẩu an toàn."
              >
                <input
                  type="checkbox"
                  checked={rememberLogin}
                  onChange={(event) => {
                    setRememberLogin(event.target.checked)
                    if (!event.target.checked) saveRememberedEmployeeCode(null)
                  }}
                  className="size-4 rounded border-border accent-primary"
                />
                Ghi nhớ mật khẩu
              </label>
              <Button
                type="submit"
                fullWidth
                loading={internalLoading}
                disabled={!internalEmployeeCode.trim() || !internalPassword}
                className="h-10"
              >
                Đăng nhập
              </Button>
            </>
          ) : (
            <>
              <div className="rounded-md border border-border bg-background p-3">
                <p className="flex items-center gap-2 text-sm font-semibold text-text">
                  <ShieldCheck aria-hidden="true" className="size-4 text-teal" />
                  Xác thực 2 lớp
                </p>
                <p className="mt-1 text-xs leading-relaxed text-text-muted">{twoFactorMessage}</p>
                <p className="mt-1.5 font-mono text-xs font-semibold text-navy">
                  {twoFactorEmployeeCode}
                </p>
              </div>
              <Input
                ref={twoFactorInputRef}
                label="Mã xác thực (6 số)"
                name="internalTwoFactorCode"
                inputMode="numeric"
                autoComplete="one-time-code"
                maxLength={6}
                pattern="\d{6}"
                placeholder="Nhập mã 6 số"
                value={twoFactorCode}
                onChange={(event) =>
                  setTwoFactorCode(event.target.value.replace(/\D/g, '').slice(0, 6))
                }
                aria-invalid={internalError ? true : undefined}
                aria-describedby={internalError ? 'login-internal-error' : undefined}
                className="h-10 tracking-[0.3em]"
                required
              />
              <Button
                type="submit"
                fullWidth
                loading={twoFactorLoading}
                disabled={twoFactorCode.length !== 6}
                className="h-10"
              >
                Xác thực &amp; vào không gian
              </Button>
              <Button
                type="button"
                variant="secondary"
                fullWidth
                onClick={handleBackToCredentials}
                className="h-10"
              >
                <ArrowLeft aria-hidden="true" className="size-4" />
                Quay lại
              </Button>
            </>
          )}

          {internalError && (
            <p id="login-internal-error" role="alert" className="text-sm font-medium text-error">
              {internalError}
            </p>
          )}
        </form>
      ) : (
        <div className="mt-4 rounded-md border border-warning/30 bg-warning/5 p-3 text-sm text-text-muted">
          Chế độ mock đang bật nên chưa thể đăng nhập bằng tài khoản nội bộ. Đặt{' '}
          <code>VITE_DATA_SOURCE=api</code> để sử dụng MLG auth API.
        </div>
      )}
    </div>
  )

  return (
    <div className="flex min-h-0 flex-1 flex-col lg:grid lg:grid-cols-12">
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
      <div className="flex min-h-0 flex-1 items-center justify-center overflow-y-auto px-3 py-4 sm:px-6 lg:col-span-5 lg:py-6">
        <div className="w-full max-w-[440px]">
          {loginCard}
          <HelpdeskInfo />
          {isLoading && (
            <div className="mt-2 flex items-center justify-center gap-2 text-xs text-text-muted">
              <Spinner size="sm" label="Đang kiểm tra phiên" />
              Đang kiểm tra phiên đăng nhập…
            </div>
          )}
        </div>
      </div>
    </div>
  )
}
