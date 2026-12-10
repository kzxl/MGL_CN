import { randomUUID } from 'node:crypto'
import type { Express, NextFunction, Request, Response } from 'express'
import { z } from 'zod'

import type { AppDatabase } from './data-store.js'
import { loginMlgApi, saveMlgApiSession } from './mlg-mhc-api.js'
import {
  fetchMlgProfile,
  loginWithMlgCredentials,
  normalizeEmployeeCode,
  verifyMlgTwoFactor,
  type MlgLoginOutcome,
  type MlgProfile,
} from './mlg-auth.js'

type SessionIssuer = (user: Record<string, unknown>, response: Response) => Promise<unknown>

const employeeCodeInput = z
  .string()
  .trim()
  .min(3)
  .max(40)
  .regex(/^[A-Za-z0-9._-]+$/, 'Mã nhân viên không hợp lệ.')

const credentialsInput = z.object({
  employeeCode: employeeCodeInput,
  password: z.string().min(1).max(200),
})
const twoFactorInput = credentialsInput.extend({
  code: z.string().regex(/^\d{6}$/, 'Mã xác thực phải gồm 6 chữ số.'),
})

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

function employeeCodeFromRequest(request: Request): string {
  const body = request.body as unknown
  return typeof body === 'object' && body !== null && 'employeeCode' in body
    ? normalizeEmployeeCode(String(body.employeeCode))
    : 'unknown'
}

function rateLimitKey(request: Request, path = request.path): string {
  return `${request.ip ?? 'unknown'}:${path}:${employeeCodeFromRequest(request)}`
}

/** Đăng nhập thành công không nên bị tính vào hạn mức thử sai. */
function resetLoginBuckets(buckets: Map<string, Bucket>, request: Request) {
  buckets.delete(rateLimitKey(request, '/api/auth/internal-login'))
  buckets.delete(rateLimitKey(request, '/api/auth/internal-login/2fa'))
}

function adminEmployeeCodes(): Set<string> {
  return new Set(
    (process.env.MLG_INTERNAL_ADMIN_EMPLOYEE_CODES ?? '')
      .split(',')
      .map((value) => normalizeEmployeeCode(value))
      .filter(Boolean),
  )
}

function rolesFor(employeeCode: string): string[] {
  return adminEmployeeCodes().has(normalizeEmployeeCode(employeeCode))
    ? ['EMPLOYEE', 'HR', 'ADMIN']
    : ['EMPLOYEE']
}

function parseRoles(raw: unknown): string[] {
  try {
    const parsed = JSON.parse(String(raw)) as unknown
    return Array.isArray(parsed)
      ? parsed.filter((role): role is string => typeof role === 'string')
      : []
  } catch {
    return []
  }
}

async function uniqueEmail(
  database: AppDatabase,
  profile: MlgProfile,
  employeeCode: string,
): Promise<string> {
  const fallback = `${employeeCode.toLowerCase()}@mylan.local`
  const candidate = profile.email?.trim().toLowerCase() || fallback
  const owner = await database.get('SELECT id FROM users WHERE LOWER(email)=LOWER(?)', [candidate])
  return owner ? `${employeeCode.toLowerCase()}-${Date.now()}@mylan.local` : candidate
}

async function provisionUser(
  database: AppDatabase,
  profile: MlgProfile,
): Promise<Record<string, unknown>> {
  const employeeCode = normalizeEmployeeCode(profile.employeeCode)
  const existing = await database.get<Record<string, unknown>>(
    'SELECT * FROM users WHERE employee_id=?',
    [employeeCode],
  )
  const existingRoles = existing ? parseRoles(existing.roles) : []
  const envRoles = rolesFor(employeeCode)
  const rolesOverride = Boolean(Number(existing?.roles_override ?? 0))
  const previousEnvRoles = existing ? parseRoles(existing.env_roles) : []
  // PATCH /api/admin/users/:id/roles là nguồn quyết định sau khi ADMIN đã đặt;
  // env chỉ seed role và bị thu hồi khi mã không còn trong cấu hình.
  const roles = rolesOverride
    ? existingRoles
    : [
        ...new Set([
          ...existingRoles.filter((role) => !previousEnvRoles.includes(role)),
          ...envRoles,
        ]),
      ]
  const nextEnvRoles = rolesOverride ? (existing?.env_roles ?? null) : JSON.stringify(envRoles)
  const department =
    profile.department || (existing ? String(existing.department) : 'Chưa cập nhật')
  const jobTitle = profile.jobTitle || (existing ? String(existing.job_title) : 'Nhân viên')
  const site = profile.site || (existing ? String(existing.site) : 'MLG')
  const fullName = profile.fullName || (existing ? String(existing.full_name) : employeeCode)
  const existingAvatar =
    existing && typeof existing.avatar_url === 'string' ? existing.avatar_url : null
  const avatarSource = existing?.avatar_source === 'CUSTOM' ? 'CUSTOM' : 'MLG'
  const avatarUrl =
    avatarSource === 'CUSTOM' ? existingAvatar : (profile.avatarUrl ?? existingAvatar)

  if (existing) {
    await database.run(
      `UPDATE users
          SET full_name=?,department=?,job_title=?,site=?,roles=?,roles_override=?,env_roles=?,
              avatar_url=?,avatar_source=?
        WHERE id=?`,
      [
        fullName,
        department,
        jobTitle,
        site,
        JSON.stringify(roles),
        rolesOverride,
        nextEnvRoles,
        avatarUrl,
        avatarSource,
        String(existing.id),
      ],
    )
    return (await database.get<Record<string, unknown>>('SELECT * FROM users WHERE id=?', [
      String(existing.id),
    ]))!
  }

  const id = `mlg-${employeeCode.toLowerCase()}`
  const email = await uniqueEmail(database, profile, employeeCode)
  await database.run(
    `INSERT INTO users
       (id,employee_id,full_name,email,department,job_title,site,company,roles,roles_override,
        env_roles,password_hash,completed_onboarding,avatar_url,avatar_source)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      id,
      employeeCode,
      fullName,
      email,
      department,
      jobTitle,
      site,
      'Mỹ Lan Group',
      JSON.stringify(envRoles),
      0,
      JSON.stringify(envRoles),
      'external:mlgauth',
      1,
      avatarUrl,
      avatarSource,
    ],
  )
  return (await database.get<Record<string, unknown>>('SELECT * FROM users WHERE id=?', [id]))!
}

function sendLoginError(response: Response, outcome: Extract<MlgLoginOutcome, { kind: 'error' }>) {
  if (outcome.retryAfterSeconds !== undefined)
    response.setHeader('Retry-After', String(outcome.retryAfterSeconds))
  return response.status(outcome.status).json({
    error: outcome.code,
    message: outcome.message,
    ...(outcome.retryAfterSeconds !== undefined
      ? { remainingSeconds: outcome.retryAfterSeconds }
      : {}),
  })
}

async function finishLogin(
  database: AppDatabase,
  issueSession: SessionIssuer,
  response: Response,
  session: Extract<MlgLoginOutcome, { kind: 'session' }>['session'],
  password: string,
) {
  const profile = await fetchMlgProfile(session.accessToken)
  const user = await provisionUser(
    database,
    profile ?? {
      employeeCode: session.employeeCode,
      fullName: session.fullName || session.employeeCode,
      department: '',
      jobTitle: '',
      site: 'MLG',
      menuPermissions: [],
      isTwoFactorEnabled: false,
    },
  )
  void loginMlgApi(session.employeeCode, password)
    .then((mlgApiToken) => {
      if (mlgApiToken) return saveMlgApiSession(database, String(user.id), mlgApiToken)
    })
    .catch(() => {
      // Đăng nhập ứng dụng vẫn thành công; token mlgapi sẽ được lấy lại ở lần đăng nhập sau.
    })
  return response.json(await issueSession(user, response))
}

/**
 * Đăng nhập bằng tài khoản nhân viên MLG thật.
 *
 * Trình duyệt chỉ gửi mã nhân viên + mật khẩu tới backend của Mỹ Lan Connect.
 * Backend băm MD5 (đúng contract của mlgauth), gọi API nội bộ, rồi cấp JWT/refresh
 * cookie của chính ứng dụng. Không lưu mật khẩu hay token thật của MLG.
 */
export function registerInternalAuthRoutes(
  app: Express,
  database: AppDatabase,
  issueSession: SessionIssuer,
) {
  const buckets = new Map<string, Bucket>()

  const loginRateLimit = (request: Request, response: Response, next: NextFunction) => {
    if (process.env.MLG_INTERNAL_LOGIN_ENABLED === 'false')
      return response.status(404).json({
        error: 'AUTH_METHOD_DISABLED',
        message: 'Đăng nhập tài khoản nội bộ đang tắt trên môi trường này.',
      })
    const limit = takeToken(buckets, rateLimitKey(request), 10, 15 * 60_000)
    if (!limit.allowed) {
      response.setHeader('Retry-After', String(limit.retryAfter))
      return response.status(429).json({
        error: 'RATE_LIMITED',
        message: 'Quá nhiều lần thử đăng nhập. Vui lòng thử lại sau ít phút.',
      })
    }
    next()
  }

  const recordLoginAudit = async (
    actorId: string | null,
    action: 'AUTH_LOGIN_SUCCESS' | 'AUTH_LOGIN_FAILED',
    employeeCode: string,
    request: Request,
    reason?: string,
  ) => {
    try {
      const ip = String(request.headers['x-forwarded-for'] ?? request.ip ?? 'unknown')
        .split(',')[0]
        ?.trim()
      await database.run(
        'INSERT INTO audit_logs (id,actor_id,action,entity_type,entity_id,detail,created_at) VALUES (?,?,?,?,?,?,?)',
        [
          `audit-${randomUUID()}`,
          actorId ?? 'system',
          action,
          'auth',
          employeeCode,
          JSON.stringify({ employeeCode, ip, ...(reason ? { reason } : {}) }),
          new Date().toISOString(),
        ],
      )
    } catch {
      // Không chặn đăng nhập nếu ghi log phụ lỗi
    }
  }

  app.post('/api/auth/internal-login', loginRateLimit, async (request, response) => {
    const parsed = credentialsInput.safeParse(request.body)
    if (!parsed.success)
      return response.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Vui lòng nhập mã nhân viên và mật khẩu.',
        issues: parsed.error.flatten(),
      })

    // Ưu tiên xác thực trực tiếp qua MLG API (nhanh ~250ms, không bị treo chờ RTVN khi VPN RTVN chậm)
    if (process.env.MLG_DIRECT_LOGIN_FIRST !== 'false') {
      try {
        const directToken = await loginMlgApi(parsed.data.employeeCode, parsed.data.password)
        if (directToken) {
          const code = normalizeEmployeeCode(directToken.employeeCode || parsed.data.employeeCode)
          const existing = await database.get<Record<string, unknown>>(
            'SELECT * FROM users WHERE UPPER(employee_id)=?',
            [code],
          )
          const user =
            existing ??
            (await provisionUser(database, {
              employeeCode: code,
              fullName: directToken.fullName || code,
              department: '',
              jobTitle: '',
              site: 'MLG',
              menuPermissions: [],
              isTwoFactorEnabled: false,
            }))
          try {
            await saveMlgApiSession(database, String(user.id), directToken)
          } catch {
            // Không chặn đăng nhập nếu lưu token phụ lỗi.
          }
          resetLoginBuckets(buckets, request)
          await recordLoginAudit(String(user.id), 'AUTH_LOGIN_SUCCESS', code, request)
          return response.json(await issueSession(user, response))
        }
      } catch {
        // Fallback sang mlgauth tập trung (hỗ trợ RTVN/SALI, 2FA và trả thông báo lỗi chuẩn).
      }
    }

    const outcome = await loginWithMlgCredentials(parsed.data.employeeCode, parsed.data.password)
    if (outcome.kind === 'error') {
      await recordLoginAudit(
        null,
        'AUTH_LOGIN_FAILED',
        normalizeEmployeeCode(parsed.data.employeeCode),
        request,
        outcome.code,
      )
      return sendLoginError(response, outcome)
    }
    if (outcome.kind === 'two-factor')
      return response.json({
        requiresTwoFactor: true,
        employeeCode: outcome.employeeCode,
        message:
          outcome.message ??
          'Tài khoản đã bật xác thực 2 lớp. Vui lòng nhập mã 6 số từ ứng dụng xác thực.',
      })

    resetLoginBuckets(buckets, request)
    await recordLoginAudit(
      null,
      'AUTH_LOGIN_SUCCESS',
      normalizeEmployeeCode(parsed.data.employeeCode),
      request,
    )
    return finishLogin(database, issueSession, response, outcome.session, parsed.data.password)
  })

  app.post('/api/auth/internal-login/2fa', loginRateLimit, async (request, response) => {
    const parsed = twoFactorInput.safeParse(request.body)
    if (!parsed.success)
      return response.status(400).json({
        error: 'VALIDATION_ERROR',
        message: 'Mã xác thực phải gồm 6 chữ số.',
        issues: parsed.error.flatten(),
      })

    const outcome = await verifyMlgTwoFactor(
      parsed.data.employeeCode,
      parsed.data.password,
      parsed.data.code,
    )
    if (outcome.kind === 'error') return sendLoginError(response, outcome)
    if (outcome.kind === 'two-factor')
      return response.status(401).json({
        error: 'INVALID_2FA_CODE',
        message: outcome.message ?? 'Mã xác thực không chính xác.',
      })

    resetLoginBuckets(buckets, request)
    await recordLoginAudit(
      null,
      'AUTH_LOGIN_SUCCESS',
      normalizeEmployeeCode(parsed.data.employeeCode),
      request,
    )
    return finishLogin(database, issueSession, response, outcome.session, parsed.data.password)
  })
}
