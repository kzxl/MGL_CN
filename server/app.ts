import cors from 'cors'
import express from 'express'
import { randomBytes, randomUUID } from 'node:crypto'
import { mkdirSync, readFileSync, unlinkSync } from 'node:fs'
import path from 'node:path'
import multer from 'multer'
import { z } from 'zod'
import {
  configureAuthDatabase,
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
import { registerClubLeaderRoutes } from './club-leader.js'
import { registerClubActivityStatsRoutes } from './club-activity-stats.js'
import { registerTournamentRoutes } from './tournaments.js'
import { registerInternalAuthRoutes } from './internal-auth.js'
import { registerMhcRoutes } from './mhc.js'
import { registerRealApiRoutes } from './real-api.js'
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
const eventUpdateInput = z.object({
  title: z.string().trim().min(5).max(160).optional(),
  category: z.enum(['SPORTS', 'LEARNING', 'CULTURE', 'CHARITY', 'ENTERTAINMENT']).optional(),
  startAt: z.string().datetime({ offset: true }).optional(),
  endAt: z.string().datetime({ offset: true }).optional(),
  location: z.string().trim().min(2).optional(),
  capacity: z.number().int().positive().max(10000).optional(),
  description: z.string().trim().min(10).max(5000).optional(),
  status: z.enum(['DRAFT', 'PUBLISHED']).optional(),
})
const approvalInput = z.object({ status: z.enum(['APPROVED', 'REJECTED']) })
const employeeIdInput = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^[A-Z0-9][A-Z0-9._-]{2,39}$/)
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
  short_code: string | null
}

/** Mã ngắn in trên vé QR/check-in; duy nhất và ổn định qua các lần hủy/đăng ký lại. */
async function generateRegistrationShortCode(database: AppDatabase) {
  for (let attempt = 0; attempt < 10; attempt += 1) {
    const shortCode = randomBytes(6).toString('hex').toUpperCase()
    const clash = await database.get('SELECT id FROM registrations WHERE short_code=?', [shortCode])
    if (!clash) return shortCode
  }
  throw new Error('Không tạo được mã vé duy nhất. Vui lòng thử lại.')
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

function isValidVideoFile(filePath: string, mimeType: string) {
  const bytes = readFileSync(filePath).subarray(0, 12)
  if (mimeType === 'video/mp4' || mimeType === 'video/quicktime')
    return bytes.subarray(4, 8).toString() === 'ftyp'
  if (mimeType === 'video/webm')
    return bytes[0] === 0x1a && bytes[1] === 0x45 && bytes[2] === 0xdf && bytes[3] === 0xa3
  return false
}

function isValidCommunityMedia(filePath: string, mimeType: string) {
  if (mimeType.startsWith('image/')) return isValidImageFile(filePath, mimeType)
  if (mimeType.startsWith('video/')) return isValidVideoFile(filePath, mimeType)
  return false
}

function mapAuthUser(user: Record<string, unknown>) {
  return {
    id: user.id,
    employeeId: user.employee_id,
    fullName: user.full_name,
    email: user.email,
    department: user.department,
    jobTitle: user.job_title,
    site: user.site,
    avatarUrl: user.avatar_url ?? undefined,
    coverUrl: user.cover_url ?? undefined,
    roles: JSON.parse(String(user.roles)) as string[],
    completedOnboarding: Boolean(user.completed_onboarding),
  }
}

export function createApp(database: AppDatabase) {
  configureAuthDatabase(database)
  const app = express()
  // Mock login/OTP chỉ dành cho dev/test và phải bật cờ rõ ràng; production luôn dùng SSO thật.
  const mockAuthEnabled =
    process.env.ALLOW_MOCK_LOGIN === 'true' &&
    ['development', 'test'].includes(process.env.NODE_ENV ?? '')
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
      user: mapAuthUser(user),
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
  const communityUpload = multer({
    storage: multer.diskStorage({
      destination: uploadDirectory,
      filename: (_request, file, callback) => {
        const extensions: Record<string, string> = {
          'image/jpeg': '.jpg',
          'image/png': '.png',
          'image/webp': '.webp',
          'video/mp4': '.mp4',
          'video/webm': '.webm',
          'video/quicktime': '.mov',
        }
        callback(null, `${randomUUID()}${extensions[file.mimetype] ?? '.bin'}`)
      },
    }),
    limits: { fileSize: 25 * 1024 * 1024, files: 1 },
    fileFilter: (_request, file, callback) =>
      callback(
        null,
        [
          'image/jpeg',
          'image/png',
          'image/webp',
          'video/mp4',
          'video/webm',
          'video/quicktime',
        ].includes(file.mimetype),
      ),
  })
  const removeUploadedFile = (value: unknown) => {
    if (typeof value !== 'string' || !value.startsWith('/uploads/')) return
    try {
      unlinkSync(path.join(uploadDirectory, path.basename(value)))
    } catch {
      // File cũ có thể đã bị xóa hoặc không còn tồn tại.
    }
  }
  const auditProfileImage = async (
    userId: string,
    action: string,
    imageKind: 'avatar' | 'cover',
    detail: Record<string, unknown>,
  ) => {
    await database.run(
      'INSERT INTO audit_logs (id,actor_id,action,entity_type,entity_id,detail,created_at) VALUES (?,?,?,?,?,?,?)',
      [
        `audit-${randomUUID()}`,
        userId,
        action,
        'user',
        userId,
        JSON.stringify({ imageKind, ...detail }),
        new Date().toISOString(),
      ],
    )
  }
  const saveProfileImage = async (
    request: express.Request,
    response: express.Response,
    imageKind: 'avatar' | 'cover',
  ) => {
    const auth = getAuth(request)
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
    const url = `/uploads/${request.file.filename}`
    const column = imageKind === 'avatar' ? 'avatar_url' : 'cover_url'
    const previous = await database.get<Record<string, unknown>>(
      `SELECT ${column} AS url FROM users WHERE id=?`,
      [auth.id],
    )
    if (imageKind === 'avatar') {
      await database.run("UPDATE users SET avatar_url=?,avatar_source='CUSTOM' WHERE id=?", [
        url,
        auth.id,
      ])
    } else {
      await database.run('UPDATE users SET cover_url=? WHERE id=?', [url, auth.id])
    }
    removeUploadedFile(previous?.url)
    await auditProfileImage(auth.id, 'USER_PROFILE_IMAGE_UPDATE', imageKind, { url })
    return response.status(201).json({ data: { url } })
  }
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
  // Danh tính người gửi luôn lấy từ token, không tin tên/phòng ban do client gửi lên.
  const currentUserProfile = async (
    request: express.Request,
    response: express.Response,
  ): Promise<{ id: string; fullName: string; department: string } | null> => {
    const userId = getAuth(request).id
    const user = await database.get<{ full_name: string; department: string }>(
      'SELECT full_name,department FROM users WHERE id=?',
      [userId],
    )
    if (!user) {
      response.status(401).json({ error: 'UNAUTHORIZED' })
      return null
    }
    return { id: userId, fullName: user.full_name, department: user.department }
  }
  const checkinRegistration = async (
    rawCode: string,
    actorId: string,
    response: express.Response,
  ) => {
    const code = normalizeTicketCode(rawCode)
    const registration = await database.get<CheckinRow>(
      `SELECT r.id,r.event_id,r.user_id,r.status,r.registered_at,r.checked_in_at,r.short_code,
              u.employee_id,u.full_name,u.department,
              e.title AS event_title,e.start_at AS event_start_at,e.end_at AS event_end_at,
              e.location AS event_location
         FROM registrations r
         JOIN users u ON u.id=r.user_id
         JOIN events e ON e.id=r.event_id
        WHERE r.id=? OR UPPER(r.short_code)=UPPER(?)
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
      shortCode: registration.short_code,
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
    const ready = state.database === 'ok' && state.schemaVersion >= 13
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
  app.post('/api/me/avatar', requireAuth, upload.single('image'), (request, response) =>
    saveProfileImage(request, response, 'avatar'),
  )
  app.post('/api/me/cover', requireAuth, upload.single('image'), (request, response) =>
    saveProfileImage(request, response, 'cover'),
  )
  app.delete('/api/me/avatar', requireAuth, async (request, response) => {
    const auth = getAuth(request)
    const previous = await database.get<Record<string, unknown>>(
      'SELECT avatar_url AS url FROM users WHERE id=?',
      [auth.id],
    )
    await database.run("UPDATE users SET avatar_url=NULL,avatar_source='MLG' WHERE id=?", [auth.id])
    removeUploadedFile(previous?.url)
    await auditProfileImage(auth.id, 'USER_PROFILE_IMAGE_DELETE', 'avatar', {})
    return response.status(204).send()
  })
  app.delete('/api/me/cover', requireAuth, async (request, response) => {
    const auth = getAuth(request)
    const previous = await database.get<Record<string, unknown>>(
      'SELECT cover_url AS url FROM users WHERE id=?',
      [auth.id],
    )
    await database.run('UPDATE users SET cover_url=NULL WHERE id=?', [auth.id])
    removeUploadedFile(previous?.url)
    await auditProfileImage(auth.id, 'USER_PROFILE_IMAGE_DELETE', 'cover', {})
    return response.status(204).send()
  })
  app.post(
    '/api/community/uploads',
    requireAuth,
    communityUpload.single('media'),
    (request, response) => {
      if (!request.file)
        return response.status(400).json({
          error: 'INVALID_MEDIA',
          message: 'Chỉ chấp nhận ảnh JPEG/PNG/WebP hoặc video MP4/WebM/MOV tối đa 25 MB.',
        })
      if (!isValidCommunityMedia(request.file.path, request.file.mimetype)) {
        unlinkSync(request.file.path)
        return response
          .status(400)
          .json({ error: 'INVALID_MEDIA', message: 'Nội dung file ảnh/video không hợp lệ.' })
      }
      return response.status(201).json({
        data: {
          url: `/uploads/${request.file.filename}`,
          mediaType: request.file.mimetype.startsWith('video/') ? 'VIDEO' : 'IMAGE',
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
  registerInternalAuthRoutes(app, database, issueSession)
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
  app.get('/api/auth/me', requireAuth, async (request, response) => {
    const user = await database.get<Record<string, unknown>>('SELECT * FROM users WHERE id=?', [
      getAuth(request).id,
    ])
    if (!user)
      return response
        .status(401)
        .json({ error: 'INVALID_TOKEN', message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' })
    return response.json({ user: mapAuthUser(user) })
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
      // Boolean thuần: SQLite adapter tự chuyển thành 1, PostgreSQL nhận đúng kiểu BOOLEAN.
      await transaction.run(
        'UPDATE users SET completed_onboarding=?,onboarding_data=? WHERE id=?',
        [true, JSON.stringify(parsed.data), userId],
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
    response.json({
      data: await database.all("SELECT * FROM events WHERE status<>'DRAFT' ORDER BY start_at ASC"),
    }),
  )
  app.get(
    '/api/admin/events',
    requireAuth,
    requireRole('HR', 'ADMIN'),
    async (_request, response) =>
      response.json({ data: await database.all('SELECT * FROM events ORDER BY start_at ASC') }),
  )
  app.get(
    '/api/admin/events/:id',
    requireAuth,
    requireRole('HR', 'ADMIN'),
    async (request, response) => {
      const item = await database.get('SELECT * FROM events WHERE id = ?', [
        String(request.params.id),
      ])
      return item
        ? response.json({ data: item })
        : response.status(404).json({ error: 'NOT_FOUND' })
    },
  )
  app.get('/api/events/:id', requireAuth, async (request, response) => {
    const eventId = String(request.params.id)
    const item = await database.get("SELECT * FROM events WHERE id = ? AND status<>'DRAFT'", [
      eventId,
    ])
    return item ? response.json({ data: item }) : response.status(404).json({ error: 'NOT_FOUND' })
  })
  app.post('/api/events', requireAuth, requireRole('HR', 'ADMIN'), async (request, response) => {
    const parsed = eventInput.safeParse(request.body)
    if (!parsed.success)
      return response.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Thông tin sự kiện không hợp lệ: tên tối thiểu 5 ký tự, mô tả tối thiểu 10 ký tự.',
        issues: parsed.error.flatten(),
      })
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
  app.patch(
    '/api/events/:id',
    requireAuth,
    requireRole('HR', 'ADMIN'),
    async (request, response) => {
      const parsed = eventUpdateInput.safeParse(request.body)
      if (!parsed.success)
        return response
          .status(400)
          .json({ error: 'VALIDATION_ERROR', issues: parsed.error.flatten() })
      const eventId = String(request.params.id)
      const existing = await database.get<Record<string, unknown>>(
        'SELECT * FROM events WHERE id=?',
        [eventId],
      )
      if (!existing) return response.status(404).json({ error: 'NOT_FOUND' })
      const d = parsed.data
      const nextStart = String(d.startAt ?? existing.start_at)
      const nextEnd = String(d.endAt ?? existing.end_at)
      if (new Date(nextEnd) <= new Date(nextStart))
        return response.status(400).json({
          error: 'INVALID_DATE_RANGE',
          message: 'Thời gian kết thúc phải sau thời gian bắt đầu.',
        })
      const columns: Array<[string, unknown]> = []
      if (d.title !== undefined) columns.push(['title', d.title])
      if (d.category !== undefined) columns.push(['category', d.category])
      if (d.startAt !== undefined) columns.push(['start_at', d.startAt])
      if (d.endAt !== undefined) columns.push(['end_at', d.endAt])
      if (d.location !== undefined) columns.push(['location', d.location])
      if (d.capacity !== undefined) columns.push(['capacity', d.capacity])
      if (d.description !== undefined) columns.push(['description', d.description])
      if (d.status !== undefined) columns.push(['status', d.status])
      if (columns.length > 0) {
        await database.run(
          `UPDATE events SET ${columns.map(([column]) => `${column}=?`).join(',')} WHERE id=?`,
          [...columns.map(([, value]) => value), eventId],
        )
      }
      return response.json({
        data: await database.get('SELECT * FROM events WHERE id=?', [eventId]),
      })
    },
  )
  app.post('/api/events/:id/register', requireAuth, async (request, response) => {
    const eventId = String(request.params.id)
    const userId = getAuth(request).id
    const event = await database.get<{
      capacity: number
      registered_count: number
      start_at: string
      end_at: string
    }>('SELECT * FROM events WHERE id = ? AND status = ?', [eventId, 'PUBLISHED'])
    if (!event) return response.status(404).json({ error: 'NOT_FOUND' })
    const now = Date.now()
    if (now >= new Date(event.end_at).getTime())
      return response.status(409).json({
        error: 'EVENT_ENDED',
        message: 'Sự kiện đã kết thúc nên không thể đăng ký.',
      })
    if (now >= new Date(event.start_at).getTime())
      return response.status(409).json({
        error: 'REGISTRATION_CLOSED',
        message: 'Sự kiện đã bắt đầu nên đã đóng đăng ký.',
      })
    if (event.registered_count >= event.capacity)
      return response.status(409).json({ error: 'EVENT_FULL' })

    const existing = await database.get<{ id: string; status: string; short_code: string | null }>(
      'SELECT id,status,short_code FROM registrations WHERE event_id=? AND user_id=?',
      [eventId, userId],
    )
    if (existing?.status === 'CHECKED_IN')
      return response.status(409).json({
        error: 'ALREADY_CHECKED_IN',
        message: 'Bạn đã check-in sự kiện này nên không thể đăng ký lại.',
      })
    // Chỉ cho tái đăng ký khi lượt cũ đã hủy; mọi trạng thái khác coi như đã đăng ký.
    if (existing && existing.status !== 'CANCELLED')
      return response.status(409).json({ error: 'ALREADY_REGISTERED' })

    const id = existing?.id ?? `registration-${randomUUID()}`
    // Giữ nguyên mã vé cũ khi đăng ký lại để vé/QR đã phát hành vẫn dùng được.
    const shortCode = existing?.short_code ?? (await generateRegistrationShortCode(database))
    await database.transaction(async (transaction) => {
      if (existing) {
        await transaction.run(
          'UPDATE registrations SET status=?,registered_at=?,short_code=?,checked_in_at=NULL,checked_in_by=NULL WHERE id=?',
          ['REGISTERED', new Date().toISOString(), shortCode, id],
        )
      } else {
        await transaction.run(
          'INSERT INTO registrations (id,event_id,user_id,status,registered_at,short_code) VALUES (?,?,?,?,?,?)',
          [id, eventId, userId, 'REGISTERED', new Date().toISOString(), shortCode],
        )
      }
      await transaction.run(
        'UPDATE events SET registered_count = registered_count + 1 WHERE id = ?',
        [eventId],
      )
    })
    return response.status(201).json({ data: { id, shortCode, status: 'REGISTERED' } })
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
    const record = await database.get<{
      event_id: string
      status: string
      checked_in_at: string | null
      event_start_at: string
    }>(
      `SELECT r.*, e.start_at AS event_start_at
         FROM registrations r JOIN events e ON e.id = r.event_id
        WHERE r.id = ? AND r.user_id = ?`,
      [registrationId, getAuth(request).id],
    )
    if (!record) return response.status(404).json({ error: 'NOT_FOUND' })
    if (record.status === 'CHECKED_IN' || record.checked_in_at)
      return response.status(409).json({
        error: 'ALREADY_CHECKED_IN',
        message: 'Vé đã check-in nên không thể hủy đăng ký.',
      })
    if (record.status === 'CANCELLED')
      return response.status(409).json({ error: 'ALREADY_CANCELLED' })
    if (Date.now() >= new Date(record.event_start_at).getTime())
      return response.status(409).json({
        error: 'EVENT_STARTED',
        message: 'Sự kiện đã bắt đầu hoặc kết thúc nên không thể hủy đăng ký.',
      })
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
  app.patch(
    '/api/admin/clubs/:id/leader',
    requireAuth,
    requireRole('ADMIN'),
    async (request, response) => {
      const parsed = z
        .object({ userId: z.string().trim().min(1).nullable() })
        .safeParse(request.body)
      if (!parsed.success) return response.status(400).json({ error: 'VALIDATION_ERROR' })
      const clubId = String(request.params.id)
      const club = await database.get<{
        id: string
        leader_name: string
        leader_user_id: string | null
      }>('SELECT id,leader_name,leader_user_id FROM clubs WHERE id=?', [clubId])
      if (!club) return response.status(404).json({ error: 'CLUB_NOT_FOUND' })
      const actor = getAuth(request)
      let leaderName = 'Chưa phân công'
      if (parsed.data.userId) {
        const user = await database.get<{ id: string; full_name: string; roles: string }>(
          'SELECT id,full_name,roles FROM users WHERE id=?',
          [parsed.data.userId],
        )
        if (!user) return response.status(404).json({ error: 'USER_NOT_FOUND' })
        const roles = JSON.parse(user.roles) as string[]
        if (!roles.includes('CLUB_LEADER'))
          await database.run('UPDATE users SET roles=? WHERE id=?', [
            JSON.stringify([...roles, 'CLUB_LEADER']),
            user.id,
          ])
        leaderName = user.full_name
      }
      await database.run('UPDATE clubs SET leader_user_id=?,leader_name=? WHERE id=?', [
        parsed.data.userId,
        leaderName,
        clubId,
      ])
      // Thu hồi CLUB_LEADER của trưởng cũ khi họ không còn phụ trách CLB nào khác.
      if (club.leader_user_id && club.leader_user_id !== parsed.data.userId) {
        const stillLeads = await database.get(
          'SELECT 1 AS found FROM clubs WHERE leader_user_id=? AND id<>? LIMIT 1',
          [club.leader_user_id, clubId],
        )
        if (!stillLeads) {
          const previousLeader = await database.get<{ roles: string }>(
            'SELECT roles FROM users WHERE id=?',
            [club.leader_user_id],
          )
          if (previousLeader) {
            const previousLeaderRoles = JSON.parse(previousLeader.roles) as string[]
            if (previousLeaderRoles.includes('CLUB_LEADER'))
              await database.run('UPDATE users SET roles=? WHERE id=?', [
                JSON.stringify(previousLeaderRoles.filter((role) => role !== 'CLUB_LEADER')),
                club.leader_user_id,
              ])
          }
        }
      }
      await database.run(
        'INSERT INTO audit_logs (id,actor_id,action,entity_type,entity_id,detail,created_at) VALUES (?,?,?,?,?,?,?)',
        [
          `audit-${randomUUID()}`,
          actor.id,
          'CLUB_ASSIGN_LEADER',
          'club',
          clubId,
          JSON.stringify({ leaderUserId: parsed.data.userId, leaderName }),
          new Date().toISOString(),
        ],
      )
      return response.json({
        data: { id: clubId, leaderUserId: parsed.data.userId, leaderName },
      })
    },
  )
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
      })
      .safeParse(request.body)
    if (!parsed.success)
      return response.status(400).json({
        error: 'VALIDATION_ERROR',
        message:
          'Thông tin đề xuất không hợp lệ: tên tối thiểu 3 ký tự, mục tiêu/hoạt động tối thiểu 10 ký tự, tối thiểu 5 thành viên.',
      })
    const actor = await currentUserProfile(request, response)
    if (!actor) return
    const id = `approval-${randomUUID()}`
    await database.run(
      'INSERT INTO approvals (id,type,title,requester,detail,status,created_at) VALUES (?,?,?,?,?,?,?)',
      [
        id,
        'CLUB',
        parsed.data.name,
        actor.fullName,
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
        content: z.string().min(1).max(2000),
        mediaUrl: z
          .string()
          .max(500)
          .regex(/^\/uploads\/[A-Za-z0-9._-]+$/, 'Đường dẫn media không hợp lệ.')
          .optional(),
      })
      .safeParse(request.body)
    if (!parsed.success) return response.status(400).json({ error: 'VALIDATION_ERROR' })
    const actor = await currentUserProfile(request, response)
    if (!actor) return
    const id = `post-${randomUUID()}`
    await database.run(
      `INSERT INTO community_posts
       (id,kind,author_name,author_department,title,content,image_url,created_at)
       VALUES (?,?,?,?,?,?,?,?)`,
      [
        id,
        'STORY',
        actor.fullName,
        actor.department,
        'Chia sẻ từ đồng nghiệp',
        parsed.data.content,
        parsed.data.mediaUrl ?? null,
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
    const parsed = z.object({ content: z.string().min(1).max(1000) }).safeParse(request.body)
    if (!parsed.success) return response.status(400).json({ error: 'VALIDATION_ERROR' })
    const actor = await currentUserProfile(request, response)
    if (!actor) return
    const id = `comment-${randomUUID()}`
    await database.run(
      'INSERT INTO community_comments (id,post_id,author_name,content,created_at) VALUES (?,?,?,?,?)',
      [
        id,
        String(request.params.id),
        actor.fullName,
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
  app.get('/api/appreciations/:employeeId', requireAuth, async (request, response) => {
    const auth = getAuth(request)
    if (String(request.params.employeeId).toUpperCase() !== auth.employeeId.toUpperCase())
      return response.status(403).json({
        error: 'FORBIDDEN',
        message: 'Bạn chỉ xem được lời cảm ơn của chính mình.',
      })
    return response.json({
      data: await database.all(
        'SELECT * FROM appreciations WHERE to_employee_id=? ORDER BY created_at DESC',
        [auth.employeeId],
      ),
    })
  })
  app.post('/api/appreciations', requireAuth, async (request, response) => {
    const parsed = z
      .object({
        toEmployeeId: z.string().min(2),
        message: z.string().min(3),
        value: z.string().min(2),
      })
      .safeParse(request.body)
    if (!parsed.success) return response.status(400).json({ error: 'VALIDATION_ERROR' })
    const actor = await currentUserProfile(request, response)
    if (!actor) return
    const recipient = await database.get<{ employee_id: string; full_name: string }>(
      'SELECT employee_id,full_name FROM users WHERE employee_id=?',
      [parsed.data.toEmployeeId.trim().toUpperCase()],
    )
    if (!recipient) return response.status(404).json({ error: 'RECIPIENT_NOT_FOUND' })
    const id = `thanks-${randomUUID()}`,
      createdAt = new Date().toISOString()
    await database.run(
      'INSERT INTO appreciations (id,from_name,to_employee_id,to_name,message,value,created_at) VALUES (?,?,?,?,?,?,?)',
      [
        id,
        actor.fullName,
        recipient.employee_id,
        recipient.full_name,
        parsed.data.message,
        parsed.data.value,
        createdAt,
      ],
    )
    return response.status(201).json({
      data: {
        id,
        fromName: actor.fullName,
        toEmployeeId: recipient.employee_id,
        toName: recipient.full_name,
        message: parsed.data.message,
        value: parsed.data.value,
        createdAt,
      },
    })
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
        'SELECT id,employee_id,full_name,email,department,company,job_title,site,roles,completed_onboarding FROM users ORDER BY full_name',
      ),
    }),
  )
  app.patch(
    '/api/admin/users/:id/roles',
    requireAuth,
    requireRole('ADMIN'),
    async (request, response) => {
      const parsed = z
        .object({
          roles: z.array(z.enum(['EMPLOYEE', 'CLUB_LEADER', 'HR', 'ADMIN', 'MHC_MANAGER'])).min(1),
        })
        .safeParse(request.body)
      if (!parsed.success) return response.status(400).json({ error: 'VALIDATION_ERROR' })
      const actor = getAuth(request)
      const userId = String(request.params.id)
      const target = await database.get<{ id: string; roles: string }>(
        'SELECT id,roles FROM users WHERE id=?',
        [userId],
      )
      if (!target) return response.status(404).json({ error: 'USER_NOT_FOUND' })
      const previousRoles = JSON.parse(target.roles) as string[]
      const roles: string[] = [...new Set(parsed.data.roles)]
      const rolesChanged =
        previousRoles.length !== roles.length || previousRoles.some((role) => !roles.includes(role))
      const sensitiveRoleChanged =
        previousRoles.includes('MHC_MANAGER') !== roles.includes('MHC_MANAGER')
      if (target.id === actor.id && sensitiveRoleChanged)
        return response.status(409).json({
          error: 'CANNOT_CHANGE_OWN_SENSITIVE_ROLE',
          message:
            'Bạn không thể tự thay đổi quyền MHC_MANAGER của chính mình. Cần một ADMIN khác thực hiện.',
        })
      const revokesAdmin = previousRoles.includes('ADMIN') && !roles.includes('ADMIN')
      if (revokesAdmin) {
        if (target.id === actor.id)
          return response.status(409).json({
            error: 'CANNOT_REVOKE_OWN_ADMIN',
            message: 'Bạn không thể tự thu hồi quyền ADMIN của chính mình.',
          })
        const admins = (await database.all<{ roles: string }>('SELECT roles FROM users')).filter(
          (user) => (JSON.parse(user.roles) as string[]).includes('ADMIN'),
        )
        if (admins.length <= 1)
          return response.status(409).json({
            error: 'LAST_ADMIN',
            message: 'Không thể thu hồi ADMIN cuối cùng của hệ thống.',
          })
      }
      const privilegedRoles = ['ADMIN', 'HR', 'MHC_MANAGER', 'CLUB_LEADER']
      const lostPrivilegedRole = previousRoles.some(
        (role) => privilegedRoles.includes(role) && !roles.includes(role),
      )
      await database.transaction(async (transaction) => {
        if (rolesChanged) {
          // PATCH là nguồn quyết định cuối cùng: đặt override để env không cộng lại
          // các role đã bị ADMIN thu hồi ở lần đăng nhập kế tiếp.
          await transaction.run(
            'UPDATE users SET roles=?,roles_override=?,env_roles=NULL WHERE id=?',
            [JSON.stringify(roles), true, userId],
          )
        }
        let revokedRefreshSessions = 0
        if (lostPrivilegedRole) {
          const revoked = await transaction.run(
            'UPDATE refresh_sessions SET revoked_at=? WHERE user_id=? AND revoked_at IS NULL',
            [new Date().toISOString(), userId],
          )
          revokedRefreshSessions = revoked.changes
        }
        await transaction.run(
          'INSERT INTO audit_logs (id,actor_id,action,entity_type,entity_id,detail,created_at) VALUES (?,?,?,?,?,?,?)',
          [
            `audit-${randomUUID()}`,
            actor.id,
            'USER_ROLES_UPDATE',
            'user',
            userId,
            JSON.stringify({
              before: previousRoles,
              after: roles,
              sensitiveRoleChanged,
              ...(lostPrivilegedRole ? { revokedRefreshSessions } : {}),
            }),
            new Date().toISOString(),
          ],
        )
      })
      return response.json({ data: { id: userId, roles } })
    },
  )
  app.get('/', (_request, response) => {
    const appBaseUrl = (process.env.APP_BASE_URL ?? 'http://localhost:5180').replace(/\/+$/, '')
    return response.json({
      service: 'mylan-connect-api',
      status: 'ok',
      health: '/api/health',
      ready: '/api/health/ready',
      console: `${appBaseUrl}/admin/api`,
      realApiTest: `${appBaseUrl}/real-api`,
      ...(process.env.NODE_ENV !== 'production' ? { devConsole: `${appBaseUrl}/dev/api` } : {}),
    })
  })
  registerMhcRoutes(app, database)
  registerClubLeaderRoutes(app, database)
  registerClubActivityStatsRoutes(app, database)
  registerTournamentRoutes(app, database)
  // Proxy thử MLG API thật chỉ dành cho công cụ ADMIN ngoài production.
  if (process.env.NODE_ENV !== 'production') registerRealApiRoutes(app)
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
