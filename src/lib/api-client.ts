const API_TOKEN_KEY = 'mylan-connect:api-token:v1'
const API_BASE_URL = import.meta.env.VITE_API_BASE_URL || '/api'

export function isApiMode(): boolean {
  return import.meta.env.VITE_DATA_SOURCE === 'api'
}
export function apiUrl(path: string): string {
  return `${API_BASE_URL}${path}`
}
export function saveApiToken(token: string): void {
  localStorage.setItem(API_TOKEN_KEY, token)
}
export function clearApiToken(): void {
  localStorage.removeItem(API_TOKEN_KEY)
}

export class ApiError extends Error {
  readonly status: number
  readonly code?: string

  constructor(message: string, status: number, code?: string) {
    super(message)
    this.name = 'ApiError'
    this.status = status
    this.code = code
  }
}

let sessionRefreshListener: ((user: unknown) => void) | undefined

/**
 * Đăng ký nhận user mới từ response /auth/refresh mà không để lib import ngược
 * vào features (tránh vòng phụ thuộc). Trả hàm hủy đăng ký.
 */
export function setSessionRefreshListener(
  handler: ((user: unknown) => void) | undefined,
): () => void {
  sessionRefreshListener = handler
  return () => {
    if (sessionRefreshListener === handler) sessionRefreshListener = undefined
  }
}

let refreshInFlight: Promise<string | null> | null = null

async function refreshAccessToken(expiredToken: string | null): Promise<string | null> {
  const latestToken = localStorage.getItem(API_TOKEN_KEY)
  // Tab khác có thể đã refresh trong lúc request này chờ 401.
  if (latestToken && latestToken !== expiredToken) return latestToken

  if (!refreshInFlight) {
    refreshInFlight = withRefreshLock(async () => {
      const lockedToken = localStorage.getItem(API_TOKEN_KEY)
      if (lockedToken && lockedToken !== expiredToken) return lockedToken
      const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
        method: 'POST',
        credentials: 'same-origin',
      })
      if (!response.ok) return null
      const body = (await response.json()) as { token?: string; user?: unknown }
      if (!body.token) return null
      saveApiToken(body.token)
      if (body.user !== undefined) sessionRefreshListener?.(body.user)
      return body.token
    }).finally(() => {
      refreshInFlight = null
    })
  }
  return refreshInFlight
}

/**
 * Gộp các request cùng hết hạn thành một lượt refresh, và tuần tự hoá giữa các tab
 * bằng Web Locks để refresh token xoay vòng không bị dùng lại token cũ.
 */
async function withRefreshLock<T>(task: () => Promise<T>): Promise<T> {
  if (typeof navigator !== 'undefined' && navigator.locks) {
    return navigator.locks.request('mylan-connect:auth-refresh', task)
  }
  return task()
}

/** Chỉ các endpoint cần phiên mới được thử refresh; login/OTP phải giữ nguyên lỗi gốc. */
function canRefreshOnUnauthorized(path: string): boolean {
  if (!path.startsWith('/auth/')) return true
  return path === '/auth/me' || path === '/auth/onboarding'
}

/** Đọc exp của JWT để refresh sớm, tránh cả loạt request cùng nhận 401. */
function accessTokenExpiresSoon(token: string, skewMs = 60_000): boolean {
  try {
    const payload = token.split('.')[1]
    if (!payload) return false
    const base64 = payload.replace(/-/g, '+').replace(/_/g, '/')
    const parsed = JSON.parse(atob(base64.padEnd(Math.ceil(base64.length / 4) * 4, '='))) as {
      exp?: unknown
    }
    return typeof parsed.exp === 'number' && parsed.exp * 1000 <= Date.now() + skewMs
  } catch {
    return false
  }
}

async function apiFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const hasBody = options.body !== undefined && options.body !== null
  const isFormData = hasBody && typeof FormData !== 'undefined' && options.body instanceof FormData
  const send = (token: string | null) =>
    fetch(`${API_BASE_URL}${path}`, {
      ...options,
      credentials: 'same-origin',
      headers: {
        ...(hasBody && !isFormData ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    })
  const refreshable = canRefreshOnUnauthorized(path)
  let tokenUsed = localStorage.getItem(API_TOKEN_KEY)
  let refreshedProactively = false
  if (refreshable && tokenUsed && accessTokenExpiresSoon(tokenUsed)) {
    const refreshedToken = await refreshAccessToken(tokenUsed)
    if (refreshedToken && refreshedToken !== tokenUsed) {
      tokenUsed = refreshedToken
      refreshedProactively = true
    }
  }
  let response = await send(tokenUsed)
  if (response.status === 401 && refreshable) {
    // Tab khác có thể vừa đăng nhập/refresh và ghi token mới. Thử lại bằng token
    // mới trước khi kết luận phiên hiện tại hết hạn — tránh tab cũ xóa phiên mới.
    const latestToken = localStorage.getItem(API_TOKEN_KEY)
    if (latestToken && latestToken !== tokenUsed) {
      tokenUsed = latestToken
      response = await send(latestToken)
    }
    if (response.status === 401 && !refreshedProactively) {
      if (localStorage.getItem(API_TOKEN_KEY) !== tokenUsed) return response
      const refreshedToken = await refreshAccessToken(tokenUsed)
      if (refreshedToken) response = await send(refreshedToken)
      else if (localStorage.getItem(API_TOKEN_KEY) === tokenUsed) {
        clearApiToken()
        window.dispatchEvent(new Event('mylan-connect:auth-expired'))
      }
    }
  }
  return response
}

async function throwApiError(response: Response): Promise<never> {
  const body = (await response.json().catch(() => ({}))) as { message?: string; error?: string }
  throw new ApiError(
    body.message ?? `API trả về lỗi ${response.status}.`,
    response.status,
    body.error,
  )
}

export async function apiRequest<T>(path: string, options: RequestInit = {}): Promise<T> {
  const response = await apiFetch(path, options)
  if (!response.ok) return throwApiError(response)
  if (response.status === 204) return undefined as T
  return response.json() as Promise<T>
}

export interface ApiDetailedResponse {
  status: number
  statusText: string
  ok: boolean
  durationMs: number
  headers: Record<string, string>
  text: string
  data: unknown
}

/** Gọi API và trả cả status/headers/body thô — dùng cho API Console. */
export async function apiRequestDetailed(
  path: string,
  options: RequestInit = {},
): Promise<ApiDetailedResponse> {
  const startedAt = Date.now()
  const response = await apiFetch(path, options)
  const text = await response.text()
  let data: unknown = null
  if (text) {
    try {
      data = JSON.parse(text) as unknown
    } catch {
      data = null
    }
  }
  return {
    status: response.status,
    statusText: response.statusText,
    ok: response.ok,
    durationMs: Date.now() - startedAt,
    headers: Object.fromEntries(response.headers.entries()),
    text,
    data,
  }
}

export async function apiDownload(path: string): Promise<Blob> {
  const response = await apiFetch(path)
  if (!response.ok) return throwApiError(response)
  return response.blob()
}
