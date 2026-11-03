import { useState } from 'react'
import {
  Activity,
  CheckCircle2,
  Copy,
  KeyRound,
  LockKeyhole,
  LogIn,
  Network,
  RefreshCw,
  Send,
  ShieldCheck,
  Terminal,
  UserRound,
} from 'lucide-react'
import { useQuery } from '@tanstack/react-query'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { apiRequest, apiRequestDetailed, isApiMode } from '@/lib/api-client'
import { md5Hex } from '@/lib/md5'

interface RealApiEnvelope {
  status: number
  ok: boolean
  durationMs: number
  contentType: string | null
  body: unknown
}

interface ApiCallResult extends RealApiEnvelope {
  label: string
}

type PasswordMode = 'md5' | 'raw' | 'sha256'
type TokenState = { accessToken: string; refreshToken: string }

const EMPTY_TOKENS: TokenState = { accessToken: '', refreshToken: '' }

function walkTokens(value: unknown, tokens: TokenState) {
  if (!value || typeof value !== 'object') return tokens
  if (Array.isArray(value)) {
    value.forEach((item) => walkTokens(item, tokens))
    return tokens
  }
  for (const [key, item] of Object.entries(value)) {
    const normalized = key.toLowerCase()
    if (typeof item === 'string') {
      if (
        !tokens.accessToken &&
        ['accesstoken', 'access_token', 'token', 'jwt', 'jwttoken', 'bearertoken'].includes(
          normalized,
        )
      )
        tokens.accessToken = item
      if (!tokens.refreshToken && ['refreshtoken', 'refresh_token'].includes(normalized))
        tokens.refreshToken = item
    } else {
      walkTokens(item, tokens)
    }
  }
  return tokens
}

function extractTokens(body: unknown): TokenState {
  return walkTokens(body, { ...EMPTY_TOKENS })
}

async function sha256Hex(value: string): Promise<string> {
  if (!globalThis.crypto?.subtle) throw new Error('Trình duyệt không hỗ trợ SHA-256.')
  const buffer = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(value))
  return Array.from(new Uint8Array(buffer))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

function statusVariant(status: number) {
  if (status >= 200 && status < 300) return 'success' as const
  if (status >= 400 && status < 500) return 'warning' as const
  return 'error' as const
}

export function RealApiTestPage() {
  const proxy = useQuery({
    queryKey: ['real-api', 'status'],
    queryFn: () => apiRequest<{ data: { enabled: boolean; baseUrl: string } }>('/real-mlg/status'),
    enabled: isApiMode(),
    retry: false,
  })
  const enabled = proxy.data?.data.enabled ?? false
  const baseUrl = proxy.data?.data.baseUrl ?? 'https://mlgauth.mylanhosting.com'

  const [employeeCode, setEmployeeCode] = useState('')
  const [password, setPassword] = useState('')
  const [passwordMode, setPasswordMode] = useState<PasswordMode>('md5')
  const [otp, setOtp] = useState('')
  const [tokens, setTokens] = useState<TokenState>(EMPTY_TOKENS)
  const [showTokens, setShowTokens] = useState(false)
  const [lastPasswordPayload, setLastPasswordPayload] = useState('')
  const [result, setResult] = useState<ApiCallResult | null>(null)
  const [error, setError] = useState('')
  const [busy, setBusy] = useState('')

  const [khuvucEmployeeId, setKhuvucEmployeeId] = useState('')
  const [khuvucModule, setKhuvucModule] = useState('')
  const [rawMethod, setRawMethod] = useState<'GET' | 'POST' | 'DELETE'>('GET')
  const [rawPath, setRawPath] = useState('/api/auth/check-ip')
  const [rawToken, setRawToken] = useState('')
  const [rawBody, setRawBody] = useState('')

  const call = async (
    label: string,
    input: {
      method: 'GET' | 'POST' | 'DELETE'
      path: string
      token?: string
      body?: unknown
    },
  ) => {
    setError('')
    setBusy(label)
    try {
      const response = await apiRequestDetailed('/real-mlg/request', {
        method: 'POST',
        body: JSON.stringify(input),
      })
      const payload = response.data as {
        data?: RealApiEnvelope
        error?: string
        message?: string
      } | null
      if (response.ok && payload?.data) {
        setResult({ label, ...payload.data })
        return payload.data
      }
      setError(payload?.message ?? `Proxy trả về lỗi ${response.status}.`)
      return null
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Không gọi được proxy API.')
      return null
    } finally {
      setBusy('')
    }
  }

  const preparePassword = async () => {
    if (passwordMode === 'md5') return md5Hex(password)
    if (passwordMode === 'sha256') return sha256Hex(password)
    return password
  }

  const applyTokens = (body: unknown) => {
    const extracted = extractTokens(body)
    if (extracted.accessToken || extracted.refreshToken) {
      setTokens(extracted)
      setRawToken(extracted.accessToken)
    }
    return extracted
  }

  const login = async () => {
    if (!employeeCode.trim() || !password) {
      setError('Nhập mã nhân viên và mật khẩu.')
      return
    }
    setError('')
    const passwordPayload = await preparePassword()
    setLastPasswordPayload(passwordPayload)
    const response = await call('POST /api/auth/login', {
      method: 'POST',
      path: '/api/auth/login',
      body: { employeeCode: employeeCode.trim(), passwordHash: passwordPayload },
    })
    if (response?.body) applyTokens(response.body)
  }

  const verify2faLogin = async () => {
    if (!employeeCode.trim() || !password || !otp.trim()) {
      setError('Nhập mã nhân viên, mật khẩu và mã 2FA.')
      return
    }
    setError('')
    const passwordPayload = lastPasswordPayload || (await preparePassword())
    setLastPasswordPayload(passwordPayload)
    const response = await call('POST /api/auth/2fa-login-verify', {
      method: 'POST',
      path: '/api/auth/2fa-login-verify',
      body: {
        employeeCode: employeeCode.trim(),
        code: otp.trim(),
        passwordHash: passwordPayload,
      },
    })
    if (response?.body) applyTokens(response.body)
  }

  const simpleCall = (
    label: string,
    method: 'GET' | 'POST' | 'DELETE',
    path: string,
    body?: unknown,
  ) => void call(label, { method, path, token: tokens.accessToken, body })

  const refresh = async () => {
    const response = await call('POST /api/auth/refresh-token', {
      method: 'POST',
      path: '/api/auth/refresh-token',
      token: tokens.accessToken,
      body: { token: tokens.accessToken, refreshToken: tokens.refreshToken },
    })
    if (response?.body) applyTokens(response.body)
  }

  const logout = async () => {
    await call('POST /api/auth/logout', {
      method: 'POST',
      path: '/api/auth/logout',
      token: tokens.accessToken,
    })
    setTokens(EMPTY_TOKENS)
    setRawToken('')
    setLastPasswordPayload('')
  }

  const khuVuc = (action: 'modules' | 'regions' | 'has-access') => {
    const id = khuvucEmployeeId.trim()
    if (!id || !/^\d+$/.test(id)) {
      setError('Employee ID khu vực phải là số.')
      return
    }
    if (action !== 'modules' && !khuvucModule.trim()) {
      setError('Nhập module cho endpoint khu vực.')
      return
    }
    const path =
      action === 'modules'
        ? `/api/auth/khuvuc/${id}/modules`
        : `/api/auth/khuvuc/${id}/${action}/${encodeURIComponent(khuvucModule.trim())}`
    simpleCall(`GET ${path}`, 'GET', path)
  }

  const sendRaw = () => {
    setError('')
    let body: unknown
    if (rawMethod !== 'GET' && rawBody.trim()) {
      try {
        body = JSON.parse(rawBody) as unknown
      } catch {
        setError('Body JSON không hợp lệ.')
        return
      }
    }
    void call(`${rawMethod} ${rawPath}`, {
      method: rawMethod,
      path: rawPath.trim(),
      token: rawToken.trim() || tokens.accessToken,
      body,
    })
  }

  const responseText =
    result?.body === null || result?.body === undefined
      ? '(empty response)'
      : typeof result.body === 'string'
        ? result.body
        : JSON.stringify(result.body, null, 2)

  return (
    <div className="min-h-dvh bg-background">
      <div className="mx-auto w-full max-w-[1400px] px-4 py-6 md:px-6">
        <header className="flex flex-col justify-between gap-4 xl:flex-row xl:items-start">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary">
                <ShieldCheck aria-hidden="true" className="mr-1 size-3.5" /> Nội bộ
              </Badge>
              <Badge variant="info">Test thực tế</Badge>
              <Badge variant={enabled ? 'success' : 'warning'}>
                {enabled ? 'Proxy sẵn sàng' : 'Proxy chưa bật'}
              </Badge>
            </div>
            <h1 className="mt-3 flex items-center gap-2 text-3xl font-bold text-navy">
              <Terminal aria-hidden="true" className="size-7 text-primary" /> MLG Auth API
            </h1>
            <p className="mt-2 max-w-3xl text-sm text-text-muted">
              Đăng nhập bằng tài khoản nhân viên thật để kiểm thử MLG Auth API. Mật khẩu không được
              lưu; chỉ giữ trong bộ nhớ trang và gửi HTTPS qua server nội bộ.
            </p>
          </div>
          <div className="flex flex-wrap gap-2 text-xs">
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-2 font-mono text-navy">
              <Network aria-hidden="true" className="size-3.5 text-primary" /> {baseUrl}
            </span>
            <span className="inline-flex items-center gap-1.5 rounded-lg border border-border bg-surface px-3 py-2 text-text-muted">
              <LockKeyhole aria-hidden="true" className="size-3.5" /> /api/auth/*
            </span>
          </div>
        </header>

        {!isApiMode() && (
          <Card className="mt-4 border-warning/30 bg-warning/5 p-4 text-sm text-warning">
            Frontend đang chạy mock. Đặt <code>VITE_DATA_SOURCE=api</code> để gọi proxy thật.
          </Card>
        )}
        {isApiMode() && !enabled && (
          <Card className="mt-4 border-warning/30 bg-warning/5 p-4 text-sm text-warning">
            Proxy MLG API thật đang tắt. Bật <code>MLG_REAL_API_PROXY_ENABLED=true</code> trong file
            môi trường của API server.
          </Card>
        )}

        <Card className="mt-4 border-error/20 bg-error/5 p-4 text-xs leading-relaxed text-text-muted">
          <strong className="text-error">Lưu ý:</strong> API thật giới hạn số lần nhập sai mật khẩu.
          Không thử nhiều lần để tránh khóa tài khoản. Swagger đặt tên trường là{' '}
          <code>passwordHash</code>; MLG auth API dùng <code>MD5(password)</code>, đây là lựa chọn
          mặc định. Chỉ chọn raw/SHA-256 khi thử nghiệm có chủ đích.
        </Card>

        <div className="mt-5 grid items-start gap-5 xl:grid-cols-[minmax(0,420px)_minmax(0,1fr)]">
          <div className="space-y-4">
            <Card className="p-5">
              <div className="flex items-center gap-2">
                <LogIn aria-hidden="true" className="size-5 text-primary" />
                <h2 className="font-heading text-xl font-bold text-navy">Đăng nhập API thật</h2>
              </div>
              <form
                className="mt-4 space-y-3"
                onSubmit={(event) => {
                  event.preventDefault()
                  void login()
                }}
              >
                <label className="block text-sm font-semibold text-text">
                  Mã nhân viên (employeeCode)
                  <input
                    value={employeeCode}
                    onChange={(event) => setEmployeeCode(event.target.value)}
                    className="field-control mt-1.5 font-mono"
                    placeholder="ML-..."
                    autoComplete="username"
                  />
                </label>
                <label className="block text-sm font-semibold text-text">
                  Mật khẩu (passwordHash)
                  <input
                    type="password"
                    value={password}
                    onChange={(event) => setPassword(event.target.value)}
                    className="field-control mt-1.5"
                    placeholder="Mật khẩu tài khoản Mỹ Lan"
                    autoComplete="current-password"
                  />
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <Select
                    label="Kiểu gửi mật khẩu"
                    value={passwordMode}
                    onChange={(event) => setPasswordMode(event.target.value as PasswordMode)}
                    options={[
                      { value: 'md5', label: 'MD5 (khuyến nghị)' },
                      { value: 'raw', label: 'Gửi trực tiếp' },
                      { value: 'sha256', label: 'SHA-256' },
                    ]}
                    hint="mlgauth dùng MD5(password) cho trường passwordHash."
                  />
                  <label className="block text-sm font-semibold text-text">
                    Mã 2FA (nếu có)
                    <input
                      value={otp}
                      onChange={(event) => setOtp(event.target.value)}
                      className="field-control mt-1.5 font-mono"
                      placeholder="6 số"
                      inputMode="numeric"
                      autoComplete="one-time-code"
                    />
                  </label>
                </div>
                <div className="flex flex-wrap gap-2">
                  <Button
                    type="submit"
                    loading={busy === 'POST /api/auth/login'}
                    disabled={!enabled || !employeeCode.trim() || !password}
                  >
                    <LogIn aria-hidden="true" className="size-4" /> Đăng nhập
                  </Button>
                  <Button
                    type="button"
                    variant="secondary"
                    loading={busy === 'POST /api/auth/2fa-login-verify'}
                    disabled={!enabled || !employeeCode.trim() || !password || !otp.trim()}
                    onClick={() => void verify2faLogin()}
                  >
                    <ShieldCheck aria-hidden="true" className="size-4" /> Xác thực 2FA
                  </Button>
                </div>
              </form>
            </Card>

            <Card className="p-5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <KeyRound aria-hidden="true" className="size-5 text-primary" />
                  <h2 className="font-heading text-xl font-bold text-navy">Token</h2>
                </div>
                <button
                  type="button"
                  onClick={() => setShowTokens((current) => !current)}
                  className="text-xs font-bold text-primary"
                >
                  {showTokens ? 'Ẩn token' : 'Hiện token'}
                </button>
              </div>
              <div className="mt-3 space-y-3">
                <label className="block text-sm font-semibold text-text">
                  Access token
                  <input
                    type={showTokens ? 'text' : 'password'}
                    value={tokens.accessToken}
                    onChange={(event) =>
                      setTokens((current) => ({ ...current, accessToken: event.target.value }))
                    }
                    className="field-control mt-1.5 font-mono text-xs"
                    placeholder="Tự động điền sau khi đăng nhập"
                  />
                </label>
                <label className="block text-sm font-semibold text-text">
                  Refresh token
                  <input
                    type={showTokens ? 'text' : 'password'}
                    value={tokens.refreshToken}
                    onChange={(event) =>
                      setTokens((current) => ({ ...current, refreshToken: event.target.value }))
                    }
                    className="field-control mt-1.5 font-mono text-xs"
                    placeholder="Tự động điền nếu API trả về"
                  />
                </label>
              </div>
              <div className="mt-3 grid grid-cols-2 gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!enabled || !tokens.accessToken || Boolean(busy)}
                  onClick={() => simpleCall('GET /api/auth/me', 'GET', '/api/auth/me')}
                >
                  <UserRound aria-hidden="true" className="size-4" /> /me
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!enabled || !tokens.accessToken || Boolean(busy)}
                  onClick={() =>
                    simpleCall('GET /api/auth/token-info', 'GET', '/api/auth/token-info')
                  }
                >
                  <Terminal aria-hidden="true" className="size-4" /> token-info
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!enabled || Boolean(busy)}
                  onClick={() => simpleCall('GET /api/auth/check-ip', 'GET', '/api/auth/check-ip')}
                >
                  <Network aria-hidden="true" className="size-4" /> check-ip
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!enabled || !tokens.accessToken || Boolean(busy)}
                  onClick={() =>
                    simpleCall('GET /api/auth/2fa-status', 'GET', '/api/auth/2fa-status')
                  }
                >
                  <ShieldCheck aria-hidden="true" className="size-4" /> 2fa-status
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  loading={busy === 'POST /api/auth/refresh-token'}
                  disabled={!enabled || !tokens.refreshToken || Boolean(busy)}
                  onClick={() => void refresh()}
                >
                  <RefreshCw aria-hidden="true" className="size-4" /> refresh
                </Button>
                <Button
                  variant="danger"
                  size="sm"
                  disabled={!enabled || !tokens.accessToken || Boolean(busy)}
                  onClick={() => void logout()}
                >
                  Đăng xuất
                </Button>
              </div>
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-2">
                <ShieldCheck aria-hidden="true" className="size-5 text-primary" />
                <h2 className="font-heading text-lg font-bold text-navy">2FA</h2>
              </div>
              <p className="mt-1 text-xs text-text-muted">
                Cần access token. Mã 2FA dùng ô phía trên.
              </p>
              <div className="mt-3 grid gap-2">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!enabled || !tokens.accessToken || Boolean(busy)}
                  onClick={() =>
                    simpleCall('POST /api/auth/2fa-setup', 'POST', '/api/auth/2fa-setup')
                  }
                >
                  Thiết lập 2FA
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!enabled || !tokens.accessToken || !otp.trim() || Boolean(busy)}
                  onClick={() =>
                    simpleCall('POST /api/auth/2fa-verify', 'POST', '/api/auth/2fa-verify', {
                      code: otp.trim(),
                    })
                  }
                >
                  Xác thực mã 2FA
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!enabled || !tokens.accessToken || !otp.trim() || Boolean(busy)}
                  onClick={() =>
                    simpleCall('POST /api/auth/2fa-disable', 'POST', '/api/auth/2fa-disable', {
                      code: otp.trim(),
                    })
                  }
                >
                  Tắt 2FA
                </Button>
              </div>
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-2">
                <Network aria-hidden="true" className="size-5 text-primary" />
                <h2 className="font-heading text-lg font-bold text-navy">Khu vực / phân quyền</h2>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-2">
                <label className="block text-sm font-semibold text-text">
                  Employee ID
                  <input
                    value={khuvucEmployeeId}
                    onChange={(event) => setKhuvucEmployeeId(event.target.value)}
                    className="field-control mt-1.5 font-mono text-xs"
                    placeholder="123"
                  />
                </label>
                <label className="block text-sm font-semibold text-text">
                  Module
                  <input
                    value={khuvucModule}
                    onChange={(event) => setKhuvucModule(event.target.value)}
                    className="field-control mt-1.5 font-mono text-xs"
                    placeholder="HR"
                  />
                </label>
              </div>
              <div className="mt-3 grid gap-2 sm:grid-cols-3">
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!enabled || !tokens.accessToken || Boolean(busy)}
                  onClick={() => khuVuc('modules')}
                >
                  modules
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!enabled || !tokens.accessToken || Boolean(busy)}
                  onClick={() => khuVuc('regions')}
                >
                  regions
                </Button>
                <Button
                  variant="secondary"
                  size="sm"
                  disabled={!enabled || !tokens.accessToken || Boolean(busy)}
                  onClick={() => khuVuc('has-access')}
                >
                  has-access
                </Button>
              </div>
            </Card>

            <Card className="p-5">
              <div className="flex items-center gap-2">
                <Send aria-hidden="true" className="size-5 text-primary" />
                <h2 className="font-heading text-lg font-bold text-navy">Raw Auth request</h2>
              </div>
              <div className="mt-3 grid gap-3 sm:grid-cols-[120px_minmax(0,1fr)]">
                <Select
                  label="Method"
                  value={rawMethod}
                  onChange={(event) =>
                    setRawMethod(event.target.value as 'GET' | 'POST' | 'DELETE')
                  }
                  options={[
                    { value: 'GET', label: 'GET' },
                    { value: 'POST', label: 'POST' },
                    { value: 'DELETE', label: 'DELETE' },
                  ]}
                />
                <label className="block text-sm font-semibold text-text">
                  Path (/api/auth/*)
                  <input
                    value={rawPath}
                    onChange={(event) => setRawPath(event.target.value)}
                    className="field-control mt-1.5 font-mono text-xs"
                    placeholder="/api/auth/activity-logs?PageIndex=1&PageSize=20"
                  />
                </label>
              </div>
              {rawMethod !== 'GET' && (
                <label className="mt-3 block text-sm font-semibold text-text">
                  Body JSON
                  <textarea
                    value={rawBody}
                    onChange={(event) => setRawBody(event.target.value)}
                    rows={4}
                    className="field-control mt-1.5 resize-y font-mono text-xs"
                    placeholder='{"code":"123456"}'
                  />
                </label>
              )}
              <label className="mt-3 block text-sm font-semibold text-text">
                Bearer token (mặc định dùng access token)
                <input
                  value={rawToken}
                  onChange={(event) => setRawToken(event.target.value)}
                  className="field-control mt-1.5 font-mono text-xs"
                  placeholder="Để trống để dùng access token ở trên"
                />
              </label>
              <Button
                className="mt-3"
                size="sm"
                loading={busy === `${rawMethod} ${rawPath}`}
                disabled={!enabled || !rawPath.trim() || Boolean(busy)}
                onClick={sendRaw}
              >
                <Send aria-hidden="true" className="size-4" /> Gửi request
              </Button>
            </Card>
          </div>

          <div className="space-y-4 xl:sticky xl:top-6">
            <Card className="p-5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <Activity aria-hidden="true" className="size-5 text-primary" />
                  <h2 className="font-heading text-xl font-bold text-navy">Kết quả</h2>
                </div>
                {result && (
                  <div className="flex flex-wrap items-center gap-2">
                    <Badge variant={statusVariant(result.status)}>
                      {result.status} {result.ok ? 'OK' : 'ERROR'}
                    </Badge>
                    <span className="text-xs text-text-muted">{result.durationMs} ms</span>
                    <button
                      type="button"
                      className="inline-flex items-center gap-1 text-xs font-bold text-primary"
                      onClick={() => {
                        void navigator.clipboard?.writeText(responseText)
                      }}
                    >
                      <Copy aria-hidden="true" className="size-3.5" /> Copy
                    </button>
                  </div>
                )}
              </div>
              {error && (
                <p role="alert" className="mt-3 rounded-lg bg-error/5 p-3 text-sm text-error">
                  {error}
                </p>
              )}
              {!result && !error && (
                <div className="mt-6 flex flex-col items-center gap-2 rounded-lg border border-dashed border-border p-8 text-center text-sm text-text-muted">
                  <CheckCircle2 aria-hidden="true" className="size-8 text-teal" />
                  Đăng nhập hoặc chọn một thao tác để xem response thật từ MLG API.
                </div>
              )}
              {result && (
                <>
                  <p className="mt-3 font-mono text-xs text-text-muted">{result.label}</p>
                  <pre className="mt-2 max-h-[640px] overflow-auto rounded-lg bg-navy p-4 text-xs leading-relaxed text-white/90">
                    {responseText}
                  </pre>
                </>
              )}
            </Card>
            <Card className="bg-navy p-5 text-white">
              <ShieldCheck aria-hidden="true" className="size-8 text-gold" />
              <h2 className="mt-3 font-heading text-lg font-bold">Lưu ý bảo mật</h2>
              <p className="mt-2 text-sm text-white/75">
                Trang chỉ dành cho kiểm thử nội bộ. Không chia sẻ token hoặc mật khẩu qua chat.
                Token chỉ lưu trong bộ nhớ trang và mất khi tải lại.
              </p>
            </Card>
          </div>
        </div>
      </div>
    </div>
  )
}
