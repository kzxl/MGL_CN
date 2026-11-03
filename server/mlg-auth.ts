import { createHash } from 'node:crypto'

import { normalizeMlgImage } from './mlg-avatar.js'

const DEFAULT_BASE_URL = 'https://mlgauth.mylanhosting.com'
const LOGIN_TIMEOUT_MS = 15_000
const PROFILE_TIMEOUT_MS = 10_000
const DEVICE_ID_HEADER = 'mylan-connect|server|server|0cpu'

export interface MlgEntitlements {
  mlg: boolean
  rtvn: boolean
  sali: boolean
}

export interface MlgProfile {
  employeeCode: string
  fullName: string
  department: string
  jobTitle: string
  email?: string
  site: string
  avatarUrl?: string
  menuPermissions: string[]
  isTwoFactorEnabled: boolean
}

export interface MlgLoginSession {
  employeeCode: string
  fullName: string
  accessToken: string
  entitlements: MlgEntitlements
}

export type MlgLoginOutcome =
  | { kind: 'session'; session: MlgLoginSession }
  | { kind: 'two-factor'; employeeCode: string; fullName: string; message?: string }
  | {
      kind: 'error'
      status: number
      code: string
      message: string
      retryAfterSeconds?: number
    }

type JsonObject = Record<string, unknown>

export function mlgAuthBaseUrl(): string {
  return (process.env.MLG_REAL_API_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '')
}

/** MLG auth API nhận MD5(password) ở trường passwordHash — không phải mật khẩu thô. */
export function mlgPasswordHash(password: string): string {
  return createHash('md5').update(password).digest('hex')
}

export function normalizeEmployeeCode(value: string): string {
  return value.trim().toUpperCase()
}

function asObject(value: unknown): JsonObject | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as JsonObject)
    : undefined
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined
}

function asNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function parseEntitlements(value: unknown): MlgEntitlements {
  const source = asObject(value) ?? {}
  const read = (key: string) => {
    const actualKey = Object.keys(source).find((item) => item.toLowerCase() === key)
    return actualKey ? Boolean(source[actualKey]) : false
  }
  return { mlg: read('mlg'), rtvn: read('rtvn'), sali: read('sali') }
}

function extractAccessToken(data: JsonObject): string | undefined {
  const directToken = asObject(data.token)
  const directAccessToken = asString(directToken?.accessToken)
  if (directAccessToken) return directAccessToken

  const directString = asString(data.token) ?? asString(data.accessToken)
  if (directString) return directString

  const tokens = data.tokens
  if (typeof tokens === 'string') return tokens
  const tokenObject = asObject(tokens)
  if (!tokenObject) return undefined

  const preferredKey =
    Object.keys(tokenObject).find((key) => key.toLowerCase() === 'mlg') ??
    Object.keys(tokenObject)[0]
  const preferred = asObject(tokenObject[preferredKey])
  return asString(preferred?.accessToken)
}

function messageFrom(body: JsonObject | undefined, fallback: string): string {
  const error = asObject(body?.error)
  if (Array.isArray(error?.details)) {
    const detail = error.details.find((item): item is string => typeof item === 'string' && !!item)
    if (detail) return detail
  }
  return asString(error?.message) ?? asString(body?.message) ?? asString(body?.error) ?? fallback
}

function errorOutcome(
  status: number,
  body: JsonObject | undefined,
  fallback: string,
): Extract<MlgLoginOutcome, { kind: 'error' }> {
  const error = asObject(body?.error)
  const upstreamCode = asString(error?.code)
  const retryAfterSeconds = asNumber(error?.remainingSeconds) ?? asNumber(error?.retryAfterSeconds)

  if (upstreamCode === 'ACCOUNT_LOCKED' || status === 429) {
    return {
      kind: 'error',
      status: 423,
      code: 'ACCOUNT_LOCKED',
      message: messageFrom(body, 'Tài khoản đang bị tạm khóa. Vui lòng thử lại sau.'),
      ...(retryAfterSeconds !== undefined ? { retryAfterSeconds } : {}),
    }
  }
  if (upstreamCode === 'IP_BLOCKED') {
    return {
      kind: 'error',
      status: 403,
      code: 'IP_BLOCKED',
      message: messageFrom(body, 'Thiết bị của bạn đã bị chặn truy cập. Vui lòng liên hệ IT.'),
    }
  }
  if (status === 400 || status === 401 || status === 403) {
    return {
      kind: 'error',
      status: 401,
      code: 'INVALID_CREDENTIALS',
      message: messageFrom(body, fallback),
    }
  }
  return {
    kind: 'error',
    status: 502,
    code: 'MLG_UNAVAILABLE',
    message: messageFrom(body, fallback),
  }
}

async function postMlgAuth(path: string, body: JsonObject) {
  const response = await fetch(`${mlgAuthBaseUrl()}${path}`, {
    method: 'POST',
    headers: {
      Accept: 'application/json',
      'Content-Type': 'application/json',
      'X-Client-Device-Id': DEVICE_ID_HEADER,
    },
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(LOGIN_TIMEOUT_MS),
  })
  const text = await response.text()
  let parsed: unknown = null
  if (text) {
    try {
      parsed = JSON.parse(text) as unknown
    } catch {
      parsed = null
    }
  }
  return { response, body: asObject(parsed) }
}

function twoFactorOutcome(
  employeeCode: string,
  data: JsonObject | undefined,
  body: JsonObject | undefined,
): Extract<MlgLoginOutcome, { kind: 'two-factor' }> {
  const message = asString(body?.message)
  return {
    kind: 'two-factor',
    employeeCode: asString(data?.employeeCode) ?? employeeCode,
    fullName: asString(data?.fullName) ?? '',
    ...(message ? { message } : {}),
  }
}

export async function loginWithMlgCredentials(
  employeeCodeInput: string,
  password: string,
): Promise<MlgLoginOutcome> {
  const employeeCode = normalizeEmployeeCode(employeeCodeInput)
  let result: Awaited<ReturnType<typeof postMlgAuth>>
  try {
    result = await postMlgAuth('/api/auth/login', {
      employeeCode,
      passwordHash: mlgPasswordHash(password),
    })
  } catch {
    return {
      kind: 'error',
      status: 504,
      code: 'MLG_UNREACHABLE',
      message: 'Không kết nối được hệ thống xác thực Mỹ Lan. Vui lòng thử lại.',
    }
  }

  const { response, body } = result
  const data = asObject(body?.data)
  if (body?.requiresTwoFactor === true || data?.requiresTwoFactor === true) {
    return twoFactorOutcome(employeeCode, data, body)
  }
  if (!response.ok || body?.success === false) {
    return errorOutcome(response.status, body, 'Mã nhân viên hoặc mật khẩu không chính xác.')
  }
  if (!data) {
    return {
      kind: 'error',
      status: 502,
      code: 'INVALID_MLG_RESPONSE',
      message: 'Hệ thống xác thực trả về dữ liệu không hợp lệ.',
    }
  }
  if (data.isTwoFactorEnabled === true) {
    return twoFactorOutcome(employeeCode, data, body)
  }

  const accessToken = extractAccessToken(data)
  if (!accessToken) {
    return {
      kind: 'error',
      status: 502,
      code: 'INVALID_MLG_RESPONSE',
      message: 'Không nhận được phiên đăng nhập từ hệ thống xác thực Mỹ Lan.',
    }
  }

  return {
    kind: 'session',
    session: {
      employeeCode: asString(data.employeeCode) ?? employeeCode,
      fullName: asString(data.fullName) ?? '',
      accessToken,
      entitlements: parseEntitlements(data.entitlements),
    },
  }
}

export async function verifyMlgTwoFactor(
  employeeCodeInput: string,
  password: string,
  code: string,
): Promise<MlgLoginOutcome> {
  const employeeCode = normalizeEmployeeCode(employeeCodeInput)
  let result: Awaited<ReturnType<typeof postMlgAuth>>
  try {
    result = await postMlgAuth('/api/auth/2fa-login-verify', {
      employeeCode,
      code,
      passwordHash: mlgPasswordHash(password),
      system: 'MLG',
    })
  } catch {
    return {
      kind: 'error',
      status: 504,
      code: 'MLG_UNREACHABLE',
      message: 'Không kết nối được hệ thống xác thực Mỹ Lan. Vui lòng thử lại.',
    }
  }

  const { response, body } = result
  const data = asObject(body?.data)
  if (!response.ok || body?.success === false) {
    const outcome = errorOutcome(response.status, body, 'Mã xác thực không chính xác.')
    if (outcome.code === 'INVALID_CREDENTIALS')
      return { ...outcome, status: 401, code: 'INVALID_2FA_CODE' }
    return outcome
  }

  const accessToken = data ? extractAccessToken(data) : undefined
  if (!data || !accessToken) {
    return {
      kind: 'error',
      status: 502,
      code: 'INVALID_MLG_RESPONSE',
      message: 'Không nhận được phiên đăng nhập sau xác thực 2 lớp.',
    }
  }

  const user = asObject(data.user)
  return {
    kind: 'session',
    session: {
      employeeCode: asString(user?.employeeCode) ?? asString(data.employeeCode) ?? employeeCode,
      fullName: asString(user?.fullName) ?? asString(data.fullName) ?? '',
      accessToken,
      entitlements: parseEntitlements(data.entitlements),
    },
  }
}

export async function fetchMlgProfile(accessToken: string): Promise<MlgProfile | undefined> {
  try {
    const response = await fetch(`${mlgAuthBaseUrl()}/api/auth/me`, {
      headers: {
        Accept: 'application/json',
        Authorization: `Bearer ${accessToken}`,
      },
      signal: AbortSignal.timeout(PROFILE_TIMEOUT_MS),
    })
    if (!response.ok) return undefined
    const body = asObject(await response.json().catch(() => null))
    if (!body || body.success === false) return undefined
    const data = asObject(body.data)
    if (!data) return undefined

    const menuPermissions = Array.isArray(data.menuPermissions)
      ? data.menuPermissions.filter(
          (item): item is string => typeof item === 'string' && item.length > 0,
        )
      : []

    const employeeCode = asString(data.employeeCode)
    const fullName = asString(data.fullName)
    if (!employeeCode || !fullName) return undefined
    const avatarUrl = normalizeMlgImage(data.hinhAnh)

    return {
      employeeCode,
      fullName,
      department: asString(data.department) ?? asString(data.phongBan) ?? '',
      jobTitle: asString(data.position) ?? asString(data.jobTitle) ?? '',
      ...(asString(data.email) ? { email: asString(data.email) } : {}),
      site: asString(data.system) ?? 'MLG',
      ...(avatarUrl ? { avatarUrl } : {}),
      menuPermissions,
      isTwoFactorEnabled: data.isTwoFactorEnabled === true,
    }
  } catch {
    return undefined
  }
}
