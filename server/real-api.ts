import type { Express, NextFunction, Request, Response } from 'express'
import { z } from 'zod'

import { requireAuth, requireRole } from './auth.js'

const DEFAULT_BASE_URL = 'https://mlgauth.mylanhosting.com'
const AUTH_PATHNAME =
  /^\/api\/auth\/(?:check-ip|login|logout|refresh-token|token-info|me|2fa-status|2fa-setup|2fa-verify|2fa-disable|2fa-login-verify|preferences(?:\/batch|\/[^/]+)?|activity-logs(?:\/stats|\/devices|\/page-visit)?|khuvuc\/\d+\/(?:modules|regions\/[^/]+|has-access\/[^/]+))$/

const proxyInput = z.object({
  method: z.enum(['GET', 'POST', 'DELETE']),
  path: z.string().trim().min(1).max(500),
  token: z.string().trim().max(4096).optional(),
  body: z.unknown().optional(),
})

function proxyEnabled() {
  if (process.env.MLG_REAL_API_PROXY_ENABLED === 'true') return true
  if (process.env.MLG_REAL_API_PROXY_ENABLED === 'false') return false
  return process.env.NODE_ENV !== 'production'
}

function baseUrl() {
  return (process.env.MLG_REAL_API_BASE_URL || DEFAULT_BASE_URL).replace(/\/+$/, '')
}

type Bucket = { count: number; resetAt: number }

function takeToken(
  buckets: Map<string, Bucket>,
  key: string,
  limit: number,
  windowMs: number,
): { allowed: boolean; retryAfter: number } {
  const now = Date.now()
  const current = buckets.get(key)
  const bucket =
    !current || current.resetAt <= now ? { count: 0, resetAt: now + windowMs } : current
  bucket.count += 1
  buckets.set(key, bucket)
  return {
    allowed: bucket.count <= limit,
    retryAfter: Math.max(1, Math.ceil((bucket.resetAt - now) / 1000)),
  }
}

export function registerRealApiRoutes(app: Express) {
  const generalBuckets = new Map<string, Bucket>()
  const loginBuckets = new Map<string, Bucket>()

  app.get('/api/real-mlg/status', requireAuth, requireRole('ADMIN'), (_request, response) => {
    response.json({
      data: {
        enabled: proxyEnabled(),
        baseUrl: baseUrl(),
        authPaths: '/api/auth/*',
      },
    })
  })

  app.post(
    '/api/real-mlg/request',
    requireAuth,
    requireRole('ADMIN'),
    (request: Request, response: Response, next: NextFunction) => {
      if (!proxyEnabled())
        return response.status(404).json({
          error: 'REAL_API_PROXY_DISABLED',
          message: 'Proxy MLG API thật đang tắt trên môi trường này.',
        })
      const general = takeToken(generalBuckets, request.ip ?? 'unknown', 120, 60_000)
      if (!general.allowed) {
        response.setHeader('Retry-After', String(general.retryAfter))
        return response.status(429).json({
          error: 'RATE_LIMITED',
          message: 'Quá nhiều request thử nghiệm. Vui lòng thử lại sau.',
        })
      }
      next()
    },
    async (request: Request, response: Response) => {
      const parsed = proxyInput.safeParse(request.body)
      if (!parsed.success)
        return response.status(400).json({
          error: 'VALIDATION_ERROR',
          message: 'Request không hợp lệ.',
        })

      let target: URL
      try {
        target = new URL(`${baseUrl()}${parsed.data.path}`)
      } catch {
        return response.status(400).json({ error: 'INVALID_PATH', message: 'Path không hợp lệ.' })
      }
      if (target.origin !== new URL(baseUrl()).origin || !AUTH_PATHNAME.test(target.pathname))
        return response.status(400).json({
          error: 'PATH_NOT_ALLOWED',
          message: 'Chỉ được gọi các endpoint /api/auth/* trong danh mục cho phép.',
        })

      if (target.pathname.endsWith('/login') || target.pathname.endsWith('/2fa-login-verify')) {
        const login = takeToken(
          loginBuckets,
          `${request.ip ?? 'unknown'}:${target.pathname}`,
          10,
          15 * 60_000,
        )
        if (!login.allowed) {
          response.setHeader('Retry-After', String(login.retryAfter))
          return response.status(429).json({
            error: 'LOGIN_RATE_LIMITED',
            message: 'Quá nhiều lần thử đăng nhập. Vui lòng thử lại sau ít phút.',
          })
        }
      }

      const startedAt = Date.now()
      try {
        const headers: Record<string, string> = { Accept: 'application/json' }
        if (parsed.data.body !== undefined) headers['Content-Type'] = 'application/json'
        if (parsed.data.token) headers.Authorization = `Bearer ${parsed.data.token}`
        const upstream = await fetch(target, {
          method: parsed.data.method,
          headers,
          ...(parsed.data.body !== undefined && parsed.data.method !== 'GET'
            ? { body: JSON.stringify(parsed.data.body) }
            : {}),
          signal: AbortSignal.timeout(20_000),
        })
        const text = await upstream.text()
        let body: unknown = text
        try {
          body = text ? (JSON.parse(text) as unknown) : null
        } catch {
          body = text
        }
        return response.json({
          data: {
            status: upstream.status,
            ok: upstream.ok,
            durationMs: Date.now() - startedAt,
            contentType: upstream.headers.get('content-type'),
            body,
          },
        })
      } catch {
        return response.status(502).json({
          error: 'REAL_API_UNREACHABLE',
          message: 'Không kết nối được MLG Auth API. Vui lòng thử lại.',
        })
      }
    },
  )
}
