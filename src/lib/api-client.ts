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

async function refreshAccessToken(): Promise<string | null> {
  const response = await fetch(`${API_BASE_URL}/auth/refresh`, {
    method: 'POST',
    credentials: 'same-origin',
  })
  if (!response.ok) return null
  const body = (await response.json()) as { token: string }
  saveApiToken(body.token)
  return body.token
}

async function apiFetch(path: string, options: RequestInit = {}): Promise<Response> {
  const send = (token: string | null) =>
    fetch(`${API_BASE_URL}${path}`, {
      ...options,
      credentials: 'same-origin',
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
        ...options.headers,
      },
    })
  let response = await send(localStorage.getItem(API_TOKEN_KEY))
  if (response.status === 401 && !path.startsWith('/auth/')) {
    const refreshedToken = await refreshAccessToken()
    if (refreshedToken) response = await send(refreshedToken)
    else {
      clearApiToken()
      window.dispatchEvent(new Event('mylan-connect:auth-expired'))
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

export async function apiDownload(path: string): Promise<Blob> {
  const response = await apiFetch(path)
  if (!response.ok) return throwApiError(response)
  return response.blob()
}
