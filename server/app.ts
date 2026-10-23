import cors from 'cors'
import express from 'express'
import { randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, unlinkSync } from 'node:fs'
import path from 'node:path'
import multer from 'multer'
import { z } from 'zod'
import {
  createRefreshToken,
  getAuth,
  hashRefreshToken,
  REFRESH_COOKIE_NAME,
  REFRESH_TOKEN_TTL_SECONDS,
  requireAuth,
  requireRole,
  signToken,
} from './auth.js'
import type { AppDatabase } from './db.js'
import { buildReportCsv, computeAdminMetrics, computeAdminReport } from './insights.js'
import {
  buildMicrosoftAuthorizationUrl,
  createSsoExchangeCode,
  createSsoState,
  exchangeMicrosoftCode,
  fetchMicrosoftProfile,
  hashSsoExchangeCode,
  microsoftSsoConfig,
} from './sso.js'

const eventInput = z.object({
  title: z.string().trim().min(5).max(160),
  category: z.enum(['SPORTS', 'LEARNING', 'CULTURE', 'CHARITY', 'ENTERTAINMENT']),
  startAt: z.string().datetime({ offset: true }),
  endAt: z.string().datetime({ offset: true }),
  location: z.string().trim().min(2),
  capacity: z.number().int().positive().max(10000),
  description: z.string().trim().min(10).max(5000),
  status: z.enum(['DRAFT', 'PUBLISHED']).default('DRAFT'),
})
const approvalInput = z.object({ status: z.enum(['APPROVED', 'REJECTED']) })
const employeeIdInput = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^ML-[A-Z0-9-]{3,30}$/)
const onboardingInput = z.object({
  interests: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  timeSlots: z.array(z.string().trim().min(1).max(80)).max(10).default([]),
  communitySuggestions: z.array(z.string().trim().min(1).max(80)).max(20).default([]),
  notifications: z
    .object({
      eventReminders: z.boolean().optional(),
      clubUpdates: z.boolean().optional(),
      appreciationFromColleagues: z.boolean().optional(),
      syncTeamsCalendar: z.boolean().optional(),
    })
    .optional(),
})
const checkinInput = z.object({ code: z.string().trim().min(1).max(200) })
const CLUB_ID_ALIASES: Record<string, string> = {
  'club-sach-tra': 'sach-tra',
  'club-cau-long': 'cau-long-chien-binh',
}

type SearchEventRow = {
  id: string
  title: string
  description: string
  location: string
  category: string
  start_at: string
  capacity: number
  registered_count: number
  status: string
}

type SearchClubRow = {
  id: string
  name: string
  description: string
  category: string
  member_count: number
}

type SearchPostRow = {
  id: string
  title: string
  content: string
  author_name: string
  created_at: string
}

type SearchUserRow = {
  id: string
  employee_id: string
  full_name: string
  department: string
  job_title: string
}

type CheckinRow = {
  id: string
  event_id: string
  user_id: string
  status: string
  registered_at: string
  checked_in_at: string | null
  employee_id: string
  full_name: string
  department: string
  event_title: string
  event_start_at: string
  event_end_at: string
  event_location: string
}

function normalizeTicketCode(raw: string) {
  const trimmed = raw.trim()
  return trimmed.startsWith('mylan-connect://ticket/')
    ? trimmed.slice('mylan-connect://ticket/'.length)
    : trimmed
}

function parseCookies(request: express.Request) {
  return Object.fromEntries(
    (request.headers.cookie ?? '')
      .split(';')
      .map((item) => item.trim().split('='))
      .filter(([key, value]) => Boolean(key && value))
      .map(([key, value]) => [key, decodeURIComponent(value)]),
  )
}

function isValidImageFile(filePath: string, mimeType: string) {
  const bytes = readFileSync(filePath).subarray(0, 12)
  if (mimeType === 'image/png')
    return bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]))
  if (mimeType === 'image/jpeg') return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
  if (mimeType === 'image/webp')
    return bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP'
  return false
}

export function createApp(database: AppDatabase) {
  const app = express()
  // Mock login/OTP chỉ dành cho dev/test. Production mặc định buộc dùng SSO thật;
  // có thể mở tạm bằng ALLOW_MOCK_LOGIN=true cho môi trường thử nghiệm nội bộ.
  const mockAuthEnabled =
    process.env.NODE_ENV !== 'production' || process.env.ALLOW_MOCK_LOGIN === 'true'
  const rejectMockAuth = (response: express.Response) =>
    response.status(404).json({
      error: 'AUTH_METHOD_DISABLED',
      message: 'Đăng nhập mock đã bị tắt. Vui lòng dùng Microsoft 365 SSO.',
    })
  const rateBuckets = new Map<string, { count: number; resetAt: number }>()
  const authRateLimit = (
    request: express.Request,
    response: express.Response,
    next: express.NextFunction,
  ) => {
    const body = request.body as unknown
    const employeeId =
      typeof body === 'object' &&
      body !== null &&
      'employeeId' in body &&
      typeof body.employeeId === 'string'
        ? body.employeeId.toUpperCase()
        : 'unknown'
    const key = `${request.ip}:${request.path}:${employeeId}`
    const now = Date.now()
    const current = rateBuckets.get(key)
    const bucket =
      !current || current.resetAt <= now ? { count: 0, resetAt: now + 15 * 60_000 } : current
    bucket.count += 1
    rateBuckets.set(key, bucket)
    if (bucket.count > 5) {
      response.setHeader('Retry-After', String(Math.ceil((bucket.resetAt - now) / 1000)))
      return response.status(429).json({ error: 'RATE_LIMITED', message: 'Thử lại sau ít phút.' })
    }
    next()
  }
  const refreshCookieOptions = {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.COOKIE_SECURE === 'true',
    path: '/api/auth',
    maxAge: REFRESH_TOKEN_TTL_SECONDS * 1000,
  }
  const ssoStateCookieOptions = {
    httpOnly: true,
    sameSite: 'lax' as const,
    secure: process.env.COOKIE_SECURE === 'true',
    path: '/api/auth',
    maxAge: 10 * 60 * 1000,
  }
  const issueSession = async (user: Record<string, unknown>, response: express.Response) => {
    const roles = JSON.parse(String(user.roles)) as string[]
    const refresh = createRefreshToken()
    const now = new Date()
    await database.run(
      'INSERT INTO refresh_sessions (token_hash,user_id,expires_at,created_at) VALUES (?,?,?,?)',
      [
        refresh.hash,
        String(user.id),
        new Date(now.getTime() + REFRESH_TOKEN_TTL_SECONDS * 1000).toISOString(),
        now.toISOString(),
      ],
    )
    response.cookie(REFRESH_COOKIE_NAME, refresh.token, refreshCookieOptions)
    return {
      token: signToken({ id: String(user.id), employeeId: String(user.employee_id), roles }),
      expiresIn: 15 * 60,
      user: {
        id: user.id,
        employeeId: user.employee_id,
        fullName: user.full_name,
        email: user.email,
        department: user.department,
        jobTitle: user.job_title,
        site: user.site,
        roles,
        completedOnboarding: Boolean(user.completed_onboarding),
      },
    }
  }
  const uploadDirectory = path.resolve(process.env.UPLOAD_DIR ?? 'uploads')
  mkdirSync(uploadDirectory, { recursive: true })
  const upload = multer({
    storage: multer.diskStorage({
      destination: uploadDirectory,
      filename: (_request, file, callback) => {
        const extension =
          file.mimetype === 'image/png' ? '.png' : file.mimetype === 'image/webp' ? '.webp' : '.jpg'
        callback(null, `${randomUUID()}${extension}`)
      },
    }),
    limits: { fileSize: 5 * 1024 * 1024, files: 1 },
    fileFilter: (_request, file, callback) =>
      callback(null, ['image/jpeg', 'image/png', 'image/webp'].includes(file.mimetype)),
  })
  app.disable('x-powered-by')
  app.use((_request, response, next) => {
    response.setHeader('X-Content-Type-Options', 'nosniff')
    response.setHeader('X-Frame-Options', 'DENY')
    response.setHeader('Referrer-Policy', 'strict-origin-when-cross-origin')
    response.setHeader('Permissions-Policy', 'camera=(), microphone=(), geolocation=()')
    next()
  })
  app.use(cors({ origin: true, credentials: false }))
  app.use(express.json({ limit: '1mb' }))
  app.use('/uploads', express.static(uploadDirectory, { fallthrough: false, maxAge: '7d' }))
  const reportRange = (
    request: express.Request,
    response: express.Response,
  ): { from?: string; to?: string } | null => {
    const parse = (value: unknown): string | undefined | null => {
      if (typeof value !== 'string' || !value.trim()) return undefined
      const date = new Date(value)
      return Number.isNaN(date.getTime()) ? null : date.toISOString()
    }
    const from = parse(request.query.from)
    const to = parse(request.query.to)
    if (from === null || to === null) {
      response.status(400).json({ error: 'INVALID_DATE_RANGE' })
      return null
    }
    return { ...(from ? { from } : {}), ...(to ? { to } : {}) }
  }
  const checkinRegistration = async (
    rawCode: string,
    actorId: string,
    response: express.Response,
  ) => {
    const code = normalizeTicketCode(rawCode)
    const registration = await database.get<CheckinRow>(
      `SELECT r.id,r.event_id,r.user_id,r.status,r.registered_at,r.checked_in_at,
              u.employee_id,u.full_name,u.department,
              e.title AS event_title,e.start_at AS event_start_at,e.end_at AS event_end_at,
              e.location AS event_location
         FROM registrations r
         JOIN users u ON u.id=r.user_id
         JOIN events e ON e.id=r.event_id
        WHERE r.id=? OR UPPER(SUBSTR(r.id,1,12))=UPPER(?)
        LIMIT 1`,
      [code, code],
    )
    if (!registration)
      return response.status(404).json({
        error: 'TICKET_NOT_FOUND',
        message: 'Mã vé không hợp lệ hoặc chưa được đăng ký.',
      })
    const details = {
      id: registration.id,
      status: registration.status,
      checkedInAt: registration.checked_in_at,
      attendee: {
        name: registration.full_name,
        employeeId: registration.employee_id,
        department: registration.department,
      },
      event: {
        id: registration.event_id,
        title: registration.event_title,
        startAt: registration.event_start_at,
        endAt: registration.event_end_at,
        location: registration.event_location,
      },
    }
    if (registration.status === 'CANCELLED')
      return response.status(409).json({
        error: 'TICKET_CANCELLED',
        message: 'Vé đã bị hủy nên không thể check-in.',
        data: details,
      })
    if (registration.status === 'CHECKED_IN')
      return response.status(409).json({
        error: 'ALREADY_CHECKED_IN',
        message: `Vé đã được check-in lúc ${new Date(
          String(registration.checked_in_at),
        ).toLocaleString('vi-VN')}.`,
        data: details,
      })
    if (registration.status !== 'REGISTERED')
      return response.status(409).json({
        error: 'TICKET_NOT_ACTIVE',
        message: 'Vé chưa được xác nhận nên chưa thể check-in.',
        data: details,
      })
    const checkedInAt = new Date().toISOString()
    const result = await database.run(
      `UPDATE registrations SET status='CHECKED_IN',checked_in_at=?,checked_in_by=?
       WHERE id=? AND status='REGISTERED'`,
      [checkedInAt, actorId, registration.id],
    )
    if (result.changes === 0)
      return response.status(409).json({
        error: 'CHECKIN_CONFLICT',
        message: 'Vé vừa được thay đổi bởi thiết bị khác. Vui lòng quét lại.',
      })
    return response.json({
      data: { ...details, status: 'CHECKED_IN', checkedInAt },
    })
  }
  app.get('/api/health', (_request, response) =>
    response.json({
      status: 'ok',
      service: 'mylan-connect-api',
      timestamp: new Date().toISOString(),
    }),
  )
  app.get('/api/health/ready', async (_request, response) => {
    const state = await database.readiness()
    const ready = state.database === 'ok' && state.schemaVersion >= 4
    return response.status(ready ? 200 : 503).json({
      status: ready ? 'ready' : 'not_ready',
      database: state.database,
      schemaVersion: state.schemaVersion,
    })
  })
  app.post(
    '/api/admin/uploads/images',
    requireAuth,
    requireRole('HR', 'ADMIN'),
    upload.single('image'),
    (request, response) => {
      if (!request.file)
        return response.status(400).json({
          error: 'INVALID_IMAGE',
          message: 'Chỉ chấp nhận ảnh JPEG, PNG hoặc WebP tối đa 5 MB.',
        })
      if (!isValidImageFile(request.file.path, request.file.mimetype)) {
        unlinkSync(request.file.path)
        return response
          .status(400)
          .json({ error: 'INVALID_IMAGE', message: 'Nội dung file ảnh không hợp lệ.' })
      }
      return response.status(201).json({
        data: {
          url: `/uploads/${request.file.filename}`,
          filename: request.file.filename,
          size: request.file.size,
          mimeType: request.file.mimetype,
        },
      })
    },
  )
  app.post('/api/auth/mock-login', authRateLimit, async (request, response) => {
    if (!mockAuthEnabled) return rejectMockAuth(response)
    const parsed = z.object({ employeeId: employeeIdInput }).safeParse(request.body)
    if (!parsed.success)
      return response
        .status(400)
        .json({ error: 'VALIDATION_ERROR', issues: parsed.error.flatten() })
    const user = await database.get('SELECT * FROM users WHERE employee_id = ?', [
      parsed.data.employeeId,
    ])
    if (!user)
      return response
        .status(401)
        .json({ error: 'INVALID_CREDENTIALS', message: 'Không tìm thấy mã nhân viên.' })
    return response.json(await issueSession(user, response))
  })
  app.post('/api/auth/request-otp', authRateLimit, async (request, response) => {
    if (!mockAuthEnabled) return rejectMockAuth(response)
    const parsed = z.object({ employeeId: employeeIdInput }).safeParse(request.body)
    if (!parsed.success) return response.status(400).json({ error: 'VALIDATION_ERROR' })
    const user = await database.get('SELECT id FROM users WHERE employee_id = ?', [
      parsed.data.employeeId,
    ])
    return user
      ? response.status(204).send()
      : response
          .status(404)
          .json({ error: 'USER_NOT_FOUND', message: 'Không tìm thấy mã nhân viên.' })
  })
  app.post('/api/auth/verify-otp', authRateLimit, async (request, response) => {
    if (!mockAuthEnabled) return rejectMockAuth(response)
    const parsed = z
      .object({ employeeId: employeeIdInput, otp: z.string().regex(/^\d{6}$/) })
      .safeParse(request.body)
    if (!parsed.success) return response.status(400).json({ error: 'VALIDATION_ERROR' })
    if (parsed.data.otp !== '202626')
      return response
        .status(401)
        .json({ error: 'INVALID_OTP', message: 'Mã OTP không đúng hoặc đã hết hạn.' })
    const user = await database.get('SELECT * FROM users WHERE employee_id = ?', [
      parsed.data.employeeId,
    ])
    if (!user)
      return response
        .status(404)
        .json({ error: 'USER_NOT_FOUND', message: 'Không tìm thấy mã nhân viên.' })
    return response.json(await issueSession(user, response))
  })
  app.post('/api/auth/refresh', async (request, response) => {
    const rawToken = parseCookies(request)[REFRESH_COOKIE_NAME]
    if (!rawToken) return response.status(401).json({ error: 'REFRESH_REQUIRED' })
    const tokenHash = hashRefreshToken(rawToken)
    const session = await database.get(
      `SELECT r.token_hash,r.expires_at,r.revoked_at,u.* FROM refresh_sessions r
         JOIN users u ON u.id=r.user_id WHERE r.token_hash=?`,
      [tokenHash],
    )
    if (!session || session.revoked_at || new Date(String(session.expires_at)) <= new Date()) {
      response.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' })
      return response.status(401).json({ error: 'INVALID_REFRESH_TOKEN' })
    }
    await database.run('UPDATE refresh_sessions SET revoked_at=? WHERE token_hash=?', [
      new Date().toISOString(),
      tokenHash,
    ])
    return response.json(await issueSession(session, response))
  })
  app.post('/api/auth/logout', async (request, response) => {
    const rawToken = parseCookies(request)[REFRESH_COOKIE_NAME]
    if (rawToken)
      await database.run('UPDATE refresh_sessions SET revoked_at=? WHERE token_hash=?', [
        new Date().toISOString(),
        hashRefreshToken(rawToken),
      ])
    response.clearCookie(REFRESH_COOKIE_NAME, { path: '/api/auth' })
    return response.status(204).send()
  })
  app.post('/api/auth/onboarding', requireAuth, async (request, response) => {
    const parsed = onboardingInput.safeParse(request.body)
    if (!parsed.success)
      return response
        .status(400)
        .json({ error: 'VALIDATION_ERROR', issues: parsed.error.flatten() })
    const userId = getAuth(request).id
    const joinedClubIds: string[] = []
    await database.transaction(async (transaction) => {
      await transaction.run(
        'UPDATE users SET completed_onboarding=1,onboarding_data=? WHERE id=?',
        [JSON.stringify(parsed.data), userId],
      )
      for (const rawId of [...new Set(parsed.data.communitySuggestions)]) {
        const clubId = CLUB_ID_ALIASES[rawId] ?? rawId
        const club = await transaction.get('SELECT id FROM clubs WHERE id=?', [clubId])
        if (!club) continue
        const existing = await transaction.get(
          'SELECT club_id FROM club_memberships WHERE club_id=? AND user_id=?',
          [clubId, userId],
        )
        if (existing) {
          joinedClubIds.push(clubId)
          continue
        }
        await transaction.run(
          'INSERT INTO club_memberships (club_id,user_id,joined_at) VALUES (?,?,?)',
          [clubId, userId, new Date().toISOString()],
        )
        await transaction.run('UPDATE clubs SET member_count=member_count+1 WHERE id=?', [clubId])
        joinedClubIds.push(clubId)
      }
    })
    return response.json({
      data: { completedOnboarding: true, joinedClubIds, onboarding: parsed.data },
    })
  })
  app.get('/api/auth/microsoft/status', (_request, response) =>
    response.json({ data: { configured: microsoftSsoConfig().configured } }),
  )
  app.get('/api/auth/microsoft/start', (_request, response) => {
    const config = microsoftSsoConfig()
    if (!config.configured)
      return response.redirect(`${config.appBaseUrl}/login?sso=not_configured`)
    const state = createSsoState()
    response.cookie('mylan_sso_state', state, ssoStateCookieOptions)
    return response.redirect(buildMicrosoftAuthorizationUrl(config, state))
  })
  app.get('/api/auth/microsoft/callback', async (request, response) => {
    const config = microsoftSsoConfig()
    if (!config.configured)
      return response.redirect(`${config.appBaseUrl}/login?sso=not_configured`)
    const code = typeof request.query.code === 'string' ? request.query.code : ''
    const state = typeof request.query.state === 'string' ? request.query.state : ''
    const expectedState = parseCookies(request).mylan_sso_state
    response.clearCookie('mylan_sso_state', { path: '/api/auth' })
    if (!code || !state || !expectedState || state !== expectedState)
      return response.redirect(`${config.appBaseUrl}/login?sso=invalid_state`)
    try {
      const accessToken = await exchangeMicrosoftCode(config, code)
      const profile = await fetchMicrosoftProfile(accessToken)
      const user = await database.get<Record<string, unknown>>(
        'SELECT * FROM users WHERE LOWER(email)=LOWER(?)',
        [profile.email],
      )
      if (!user) return response.redirect(`${config.appBaseUrl}/login?sso=account_not_linked`)
      await database.run(
        'UPDATE users SET full_name=?,department=?,job_title=?,onboarding_data=COALESCE(onboarding_data,?) WHERE id=?',
        [
          profile.displayName,
          profile.department ?? String(user.department),
          profile.jobTitle ?? String(user.job_title),
          JSON.stringify({ microsoftId: profile.id, email: profile.email }),
          String(user.id),
        ],
      )
      const exchange = createSsoExchangeCode()
      const now = new Date()
      await database.run(
        'DELETE FROM sso_login_codes WHERE expires_at <= ? OR used_at IS NOT NULL',
        [now.toISOString()],
      )
      await database.run(
        'INSERT INTO sso_login_codes (code_hash,user_id,expires_at,created_at) VALUES (?,?,?,?)',
        [
          exchange.hash,
          String(user.id),
          new Date(now.getTime() + 60_000).toISOString(),
          now.toISOString(),
        ],
      )
      return response.redirect(
        `${config.appBaseUrl}/login?sso_code=${encodeURIComponent(exchange.code)}`,
      )
    } catch {
      return response.redirect(`${config.appBaseUrl}/login?sso=failed`)
    }
  })
  app.post('/api/auth/microsoft/exchange', async (request, response) => {
    const parsed = z.object({ code: z.string().trim().min(10).max(200) }).safeParse(request.body)
    if (!parsed.success) return response.status(400).json({ error: 'VALIDATION_ERROR' })
    const record = await database.get<Record<string, unknown>>(
      `SELECT c.user_id,c.expires_at,c.used_at,u.* FROM sso_login_codes c
         JOIN users u ON u.id=c.user_id WHERE c.code_hash=?`,
      [hashSsoExchangeCode(parsed.data.code)],
    )
    if (!record || record.used_at || new Date(String(record.expires_at)) <= new Date())
      return response.status(401).json({ error: 'INVALID_SSO_CODE' })
    await database.run('UPDATE sso_login_codes SET used_at=? WHERE code_hash=?', [
      new Date().toISOString(),
      hashSsoExchangeCode(parsed.data.code),
    ])
    return response.json(await issueSession(record, response))
  })
  app.get('/api/events', requireAuth, async (_request, response) =>
    response.json({ data: await database.all('SELECT * FROM events ORDER BY start_at ASC') }),
  )
  app.get('/api/events/:id', requireAuth, async (request, response) => {
    const eventId = String(request.params.id)
    const item = await database.get('SELECT * FROM events WHERE id = ?', [eventId])
    return item ? response.json({ data: item }) : response.status(404).json({ error: 'NOT_FOUND' })
  })
  app.post('/api/events', requireAuth, requireRole('HR', 'ADMIN'), async (request, response) => {
    const parsed = eventInput.safeParse(request.body)
    if (!parsed.success)
      return response
        .status(400)
        .json({ error: 'VALIDATION_ERROR', issues: parsed.error.flatten() })
    if (new Date(parsed.data.endAt) <= new Date(parsed.data.startAt))
      return response.status(400).json({
        error: 'INVALID_DATE_RANGE',
        message: 'Thời gian kết thúc phải sau thời gian bắt đầu.',
      })
    const id = `event-${randomUUID()}`
    const now = new Date().toISOString()
    const d = parsed.data
    await database.run(
      `INSERT INTO events (id,title,category,start_at,end_at,location,capacity,registered_count,description,status,created_by,created_at) VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        id,
        d.title,
        d.category,
        d.startAt,
        d.endAt,
        d.location,
        d.capacity,
        0,
        d.description,
        d.status,
        getAuth(request).id,
        now,
      ],
    )
    return response
      .status(201)
      .json({ data: await database.get('SELECT * FROM events WHERE id = ?', [id]) })
  })
  app.post('/api/events/:id/register', requireAuth, async (request, response) => {
    const eventId = String(request.params.id)
    const userId = getAuth(request).id
    const event = await database.get<{ capacity: number; registered_count: number }>(
      'SELECT * FROM events WHERE id = ? AND status = ?',
      [eventId, 'PUBLISHED'],
    )
    if (!event) return response.status(404).json({ error: 'NOT_FOUND' })
    if (event.registered_count >= event.capacity)
      return response.status(409).json({ error: 'EVENT_FULL' })

    const existing = await database.get<{ id: string; status: string }>(
      'SELECT id,status FROM registrations WHERE event_id=? AND user_id=?',
      [eventId, userId],
    )
    if (existing?.status === 'REGISTERED')
      return response.status(409).json({ error: 'ALREADY_REGISTERED' })

    const id = existing?.id ?? `registration-${randomUUID()}`
    await database.transaction(async (transaction) => {
      if (existing) {
        await transaction.run('UPDATE registrations SET status=?,registered_at=? WHERE id=?', [
          'REGISTERED',
          new Date().toISOString(),
          id,
        ])
      } else {
        await transaction.run(
          'INSERT INTO registrations (id,event_id,user_id,status,registered_at) VALUES (?,?,?,?,?)',
          [id, eventId, userId, 'REGISTERED', new Date().toISOString()],
        )
      }
      await transaction.run(
        'UPDATE events SET registered_count = registered_count + 1 WHERE id = ?',
        [eventId],
      )
    })
    return response.status(201).json({ data: { id, status: 'REGISTERED' } })
  })
  app.get('/api/registrations/me', requireAuth, async (request, response) => {
    const data = await database.all(
      `SELECT r.*, u.employee_id, u.full_name, u.department
      FROM registrations r JOIN users u ON u.id = r.user_id
      WHERE r.user_id = ? ORDER BY r.registered_at DESC`,
      [getAuth(request).id],
    )
    return response.json({ data })
  })
  app.delete('/api/registrations/:id', requireAuth, async (request, response) => {
    const registrationId = String(request.params.id)
    const record = await database.get<{ event_id: string; status: string }>(
      'SELECT * FROM registrations WHERE id = ? AND user_id = ?',
      [registrationId, getAuth(request).id],
    )
    if (!record) return response.status(404).json({ error: 'NOT_FOUND' })
    if (record.status === 'CANCELLED')
      return response.status(409).json({ error: 'ALREADY_CANCELLED' })
    await database.transaction(async (transaction) => {
      await transaction.run('UPDATE registrations SET status = ? WHERE id = ?', [
        'CANCELLED',
        registrationId,
      ])
      await transaction.run(
        'UPDATE events SET registered_count = MAX(registered_count - 1, 0) WHERE id = ?',
        [record.event_id],
      )
    })
    return response.json({
      data: await database.get(
        `SELECT r.*, u.employee_id, u.full_name, u.department FROM registrations r JOIN users u ON u.id=r.user_id WHERE r.id=?`,
        [registrationId],
      ),
    })
  })
  app.post(
    '/api/registrations/:id/checkin',
    requireAuth,
    requireRole('HR', 'ADMIN'),
    async (request, response) =>
      checkinRegistration(String(request.params.id), getAuth(request).id, response),
  )
  app.post(
    '/api/admin/checkin',
    requireAuth,
    requireRole('HR', 'ADMIN'),
    async (request, response) => {
      const parsed = checkinInput.safeParse(request.body)
      if (!parsed.success) return response.status(400).json({ error: 'VALIDATION_ERROR' })
      return checkinRegistration(parsed.data.code, getAuth(request).id, response)
    },
  )
  app.get('/api/search', requireAuth, async (request, response) => {
    const raw = typeof request.query.q === 'string' ? request.query.q : ''
    const query = raw.trim().slice(0, 100)
    if (!query) return response.json({ data: { events: [], clubs: [], posts: [], people: [] } })
    const normalized = query.toLocaleLowerCase('vi')
    const matches = (...values: Array<string | null | undefined>) =>
      values.join(' ').toLocaleLowerCase('vi').includes(normalized)
    const [eventRows, clubRows, postRows, userRows] = await Promise.all([
      database.all<SearchEventRow>(
        `SELECT id,title,description,location,category,start_at,capacity,registered_count,status
           FROM events WHERE status<>'DRAFT' ORDER BY start_at ASC`,
      ),
      database.all<SearchClubRow>(
        'SELECT id,name,description,category,member_count FROM clubs ORDER BY member_count DESC',
      ),
      database.all<SearchPostRow>(
        'SELECT id,title,content,author_name,created_at FROM community_posts ORDER BY created_at DESC',
      ),
      database.all<SearchUserRow>(
        'SELECT id,employee_id,full_name,department,job_title FROM users ORDER BY full_name',
      ),
    ])
    const currentUserId = getAuth(request).id
    return response.json({
      data: {
        events: eventRows
          .filter((item) => matches(item.title, item.description, item.location))
          .slice(0, 10),
        clubs: clubRows.filter((item) => matches(item.name, item.description)).slice(0, 10),
        posts: postRows
          .filter((item) => matches(item.title, item.content, item.author_name))
          .slice(0, 10),
        people: userRows
          .filter(
            (item) =>
              item.id !== currentUserId &&
              matches(item.full_name, item.department, item.job_title, item.employee_id),
          )
          .slice(0, 10),
      },
    })
  })
  app.get('/api/users/colleagues', requireAuth, async (request, response) => {
    const raw = typeof request.query.q === 'string' ? request.query.q : ''
    const query = raw.trim().slice(0, 100)
    const normalized = query.toLocaleLowerCase('vi')
    const currentUserId = getAuth(request).id
    const users = await database.all<SearchUserRow>(
      'SELECT id,employee_id,full_name,department,job_title FROM users ORDER BY full_name',
    )
    const data = users
      .filter(
        (item) =>
          item.id !== currentUserId &&
          (!normalized ||
            `${item.full_name} ${item.employee_id} ${item.department} ${item.job_title}`
              .toLocaleLowerCase('vi')
              .includes(normalized)),
      )
      .slice(0, 50)
    return response.json({ data })
  })
  app.get('/api/clubs', requireAuth, async (request, response) => {
    const data = await database.all(
      `SELECT c.*, CASE WHEN m.user_id IS NULL THEN 0 ELSE 1 END AS is_joined
      FROM clubs c LEFT JOIN club_memberships m ON m.club_id=c.id AND m.user_id=? ORDER BY c.member_count DESC`,
      [getAuth(request).id],
    )
    return response.json({ data })
  })
  app.post('/api/clubs/:id/membership', requireAuth, async (request, response) => {
    const clubId = String(request.params.id)
    const userId = getAuth(request).id
    const existing = await database.get(
      'SELECT club_id FROM club_memberships WHERE club_id=? AND user_id=?',
      [clubId, userId],
    )
    await database.transaction(async (transaction) => {
      if (existing) {
        await transaction.run('DELETE FROM club_memberships WHERE club_id=? AND user_id=?', [
          clubId,
          userId,
        ])
        await transaction.run('UPDATE clubs SET member_count=MAX(member_count-1,0) WHERE id=?', [
          clubId,
        ])
      } else {
        await transaction.run(
          'INSERT INTO club_memberships (club_id,user_id,joined_at) VALUES (?,?,?)',
          [clubId, userId, new Date().toISOString()],
        )
        await transaction.run('UPDATE clubs SET member_count=member_count+1 WHERE id=?', [clubId])
      }
    })
    return response.json({
      data: await database.get(
        `SELECT c.*, CASE WHEN m.user_id IS NULL THEN 0 ELSE 1 END AS is_joined FROM clubs c LEFT JOIN club_memberships m ON m.club_id=c.id AND m.user_id=? WHERE c.id=?`,
        [userId, clubId],
      ),
    })
  })
  app.post('/api/clubs/proposals', requireAuth, async (request, response) => {
    const parsed = z
      .object({
        name: z.string().min(3),
        purpose: z.string().min(10),
        activities: z.string().min(10),
        expectedMembers: z.number().int().min(5),
        proposerName: z.string().min(2),
      })
      .safeParse(request.body)
    if (!parsed.success) return response.status(400).json({ error: 'VALIDATION_ERROR' })
    const id = `approval-${randomUUID()}`
    await database.run(
      'INSERT INTO approvals (id,type,title,requester,detail,status,created_at) VALUES (?,?,?,?,?,?,?)',
      [
        id,
        'CLUB',
        parsed.data.name,
        parsed.data.proposerName,
        `${parsed.data.expectedMembers} thành viên · ${parsed.data.purpose} · ${parsed.data.activities}`,
        'PENDING',
        new Date().toISOString(),
      ],
    )
    return response.status(201).json({ data: { id } })
  })

  app.get('/api/community/posts', requireAuth, async (request, response) => {
    const data = await database.all(
      `SELECT p.*, COUNT(DISTINCT l.user_id) AS like_count, COUNT(DISTINCT c.id) AS comment_count,
    MAX(CASE WHEN l.user_id=? THEN 1 ELSE 0 END) AS liked_by_current_user FROM community_posts p
    LEFT JOIN community_likes l ON l.post_id=p.id LEFT JOIN community_comments c ON c.post_id=p.id GROUP BY p.id ORDER BY p.created_at DESC`,
      [getAuth(request).id],
    )
    return response.json({
      data: await Promise.all(
        data.map(async (post) => ({
          ...post,
          comments: await database.all(
            'SELECT * FROM community_comments WHERE post_id=? ORDER BY created_at ASC',
            [String(post.id)],
          ),
        })),
      ),
    })
  })
  app.post('/api/community/posts', requireAuth, async (request, response) => {
    const parsed = z
      .object({
        authorName: z.string().min(2),
        authorDepartment: z.string().min(2),
        content: z.string().min(1).max(2000),
      })
      .safeParse(request.body)
    if (!parsed.success) return response.status(400).json({ error: 'VALIDATION_ERROR' })
    const id = `post-${randomUUID()}`
    await database.run(
      'INSERT INTO community_posts (id,kind,author_name,author_department,title,content,created_at) VALUES (?,?,?,?,?,?,?)',
      [
        id,
        'STORY',
        parsed.data.authorName,
        parsed.data.authorDepartment,
        'Chia sẻ từ đồng nghiệp',
        parsed.data.content,
        new Date().toISOString(),
      ],
    )
    return response.status(201).json({ data: { id } })
  })
  app.post('/api/community/posts/:id/like', requireAuth, async (request, response) => {
    const postId = String(request.params.id),
      userId = getAuth(request).id
    const existing = await database.get(
      'SELECT post_id FROM community_likes WHERE post_id=? AND user_id=?',
      [postId, userId],
    )
    if (existing)
      await database.run('DELETE FROM community_likes WHERE post_id=? AND user_id=?', [
        postId,
        userId,
      ])
    else
      await database.run('INSERT INTO community_likes (post_id,user_id) VALUES (?,?)', [
        postId,
        userId,
      ])
    return response.json({ data: { liked: !existing } })
  })
  app.post('/api/community/posts/:id/comments', requireAuth, async (request, response) => {
    const parsed = z
      .object({ authorName: z.string().min(2), content: z.string().min(1).max(1000) })
      .safeParse(request.body)
    if (!parsed.success) return response.status(400).json({ error: 'VALIDATION_ERROR' })
    const id = `comment-${randomUUID()}`
    await database.run(
      'INSERT INTO community_comments (id,post_id,author_name,content,created_at) VALUES (?,?,?,?,?)',
      [
        id,
        String(request.params.id),
        parsed.data.authorName,
        parsed.data.content,
        new Date().toISOString(),
      ],
    )
    return response.status(201).json({ data: { id } })
  })

  app.get('/api/notifications', requireAuth, async (request, response) =>
    response.json({
      data: await database.all(
        'SELECT * FROM notifications WHERE user_id=? ORDER BY created_at DESC',
        [getAuth(request).id],
      ),
    }),
  )
  app.patch('/api/notifications/:id/read', requireAuth, async (request, response) => {
    await database.run('UPDATE notifications SET is_read=1 WHERE id=? AND user_id=?', [
      String(request.params.id),
      getAuth(request).id,
    ])
    return response.status(204).send()
  })
  app.patch('/api/notifications/read-all', requireAuth, async (request, response) => {
    await database.run('UPDATE notifications SET is_read=1 WHERE user_id=?', [getAuth(request).id])
    return response.status(204).send()
  })
  app.get('/api/appreciations/:employeeId', requireAuth, async (request, response) =>
    response.json({
      data: await database.all(
        'SELECT * FROM appreciations WHERE to_employee_id=? ORDER BY created_at DESC',
        [String(request.params.employeeId)],
      ),
    }),
  )
  app.post('/api/appreciations', requireAuth, async (request, response) => {
    const parsed = z
      .object({
        fromName: z.string().min(2),
        toEmployeeId: z.string().min(2),
        toName: z.string().min(2),
        message: z.string().min(3),
        value: z.string().min(2),
      })
      .safeParse(request.body)
    if (!parsed.success) return response.status(400).json({ error: 'VALIDATION_ERROR' })
    const id = `thanks-${randomUUID()}`,
      createdAt = new Date().toISOString()
    await database.run(
      'INSERT INTO appreciations (id,from_name,to_employee_id,to_name,message,value,created_at) VALUES (?,?,?,?,?,?,?)',
      [
        id,
        parsed.data.fromName,
        parsed.data.toEmployeeId,
        parsed.data.toName,
        parsed.data.message,
        parsed.data.value,
        createdAt,
      ],
    )
    return response.status(201).json({ data: { id, ...parsed.data, createdAt } })
  })
  app.get(
    '/api/admin/approvals',
    requireAuth,
    requireRole('HR', 'ADMIN'),
    async (_request, response) =>
      response.json({
        data: await database.all('SELECT * FROM approvals ORDER BY created_at DESC'),
      }),
  )
  app.patch(
    '/api/admin/approvals/:id',
    requireAuth,
    requireRole('HR', 'ADMIN'),
    async (request, response) => {
      const approvalId = String(request.params.id)
      const parsed = approvalInput.safeParse(request.body)
      if (!parsed.success) return response.status(400).json({ error: 'VALIDATION_ERROR' })
      const result = await database.run(
        'UPDATE approvals SET status=?, reviewed_by=?, reviewed_at=? WHERE id=? AND status=?',
        [parsed.data.status, getAuth(request).id, new Date().toISOString(), approvalId, 'PENDING'],
      )
      if (result.changes === 0) return response.status(409).json({ error: 'NOT_PENDING' })
      return response.json({
        data: await database.get('SELECT * FROM approvals WHERE id=?', [approvalId]),
      })
    },
  )
  app.get(
    '/api/admin/metrics',
    requireAuth,
    requireRole('HR', 'ADMIN'),
    async (_request, response) => response.json({ data: await computeAdminMetrics(database) }),
  )
  app.get(
    '/api/admin/reports/export',
    requireAuth,
    requireRole('HR', 'ADMIN'),
    async (request, response) => {
      const range = reportRange(request, response)
      if (!range) return
      const report = await computeAdminReport(database, range)
      response.setHeader('Content-Type', 'text/csv; charset=utf-8')
      response.setHeader('Content-Disposition', 'attachment; filename="my-lan-connect-report.csv"')
      return response.send(buildReportCsv(report))
    },
  )
  app.get(
    '/api/admin/reports',
    requireAuth,
    requireRole('HR', 'ADMIN'),
    async (request, response) => {
      const range = reportRange(request, response)
      if (!range) return
      return response.json({ data: await computeAdminReport(database, range) })
    },
  )
  app.get(
    '/api/admin/settings',
    requireAuth,
    requireRole('HR', 'ADMIN'),
    async (_request, response) =>
      response.json({ data: await database.get('SELECT * FROM admin_settings WHERE id=1') }),
  )
  app.put(
    '/api/admin/settings',
    requireAuth,
    requireRole('HR', 'ADMIN'),
    async (request, response) => {
      const parsed = z
        .object({
          emailNotifications: z.boolean(),
          approvalDigest: z.boolean(),
          automaticCheckin: z.boolean(),
          requireTwoApprovers: z.boolean(),
        })
        .safeParse(request.body)
      if (!parsed.success) return response.status(400).json({ error: 'VALIDATION_ERROR' })
      const s = parsed.data
      await database.run(
        'UPDATE admin_settings SET email_notifications=?,approval_digest=?,automatic_checkin=?,require_two_approvers=? WHERE id=1',
        [s.emailNotifications, s.approvalDigest, s.automaticCheckin, s.requireTwoApprovers],
      )
      return response.json({ data: s })
    },
  )
  app.get('/api/admin/users', requireAuth, requireRole('HR', 'ADMIN'), async (_request, response) =>
    response.json({
      data: await database.all(
        'SELECT id,employee_id,full_name,email,department,job_title,site,roles,completed_onboarding FROM users ORDER BY full_name',
      ),
    }),
  )
  app.patch(
    '/api/admin/users/:id/roles',
    requireAuth,
    requireRole('HR', 'ADMIN'),
    async (request, response) => {
      const parsed = z
        .object({ roles: z.array(z.enum(['EMPLOYEE', 'CLUB_LEADER', 'HR', 'ADMIN'])).min(1) })
        .safeParse(request.body)
      if (!parsed.success) return response.status(400).json({ error: 'VALIDATION_ERROR' })
      await database.run('UPDATE users SET roles=? WHERE id=?', [
        JSON.stringify(parsed.data.roles),
        String(request.params.id),
      ])
      return response.status(204).send()
    },
  )
  app.use((_request, response) => response.status(404).json({ error: 'ROUTE_NOT_FOUND' }))
  app.use(
    (
      error: unknown,
      _request: express.Request,
      response: express.Response,
      _next: express.NextFunction,
    ) => {
      if (error instanceof multer.MulterError) {
        const status = error.code === 'LIMIT_FILE_SIZE' ? 413 : 400
        return response
          .status(status)
          .json({ error: error.code, message: 'File upload không hợp lệ.' })
      }
      const message = error instanceof Error ? error.message : 'Lỗi máy chủ'
      response.status(500).json({ error: 'INTERNAL_ERROR', message })
    },
  )
  return app
}
