// @vitest-environment node
import { createHash } from 'node:crypto'
import request from 'supertest'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { createApp } from './app.js'
import { createDatabase } from './db.js'

const EMPLOYEE_CODE = 'MLG00001'
const PASSWORD = 'test-password'
const PASSWORD_HASH = createHash('md5').update(PASSWORD).digest('hex')

function jsonResponse(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { 'Content-Type': 'application/json' },
  })
}

const loginSuccess = {
  success: true,
  statusCode: 200,
  message: 'Xác thực SSO thành công.',
  data: {
    ssoSuccess: true,
    employeeCode: EMPLOYEE_CODE,
    fullName: 'Nguyễn Văn Test',
    entitlements: { mlg: true, rtvn: false, sali: false },
    tokens: {
      MLG: {
        accessToken: 'real-access-token',
        validTo: '2026-10-27T15:00:00+07:00',
        sessionExpiresAt: '2026-10-27T15:00:00+07:00',
      },
    },
    isTwoFactorEnabled: false,
  },
}

const profileSuccess = {
  success: true,
  statusCode: 200,
  data: {
    userId: 9999,
    employeeCode: EMPLOYEE_CODE,
    fullName: 'Nguyễn Văn Test',
    department: 'IT',
    position: 'Nhân viên',
    system: 'MLG',
    hinhAnh: '0xFFD8FFE000104A4649460001',
    menuPermissions: ['HR', 'ADMIN'],
    isTwoFactorEnabled: false,
  },
}

const mlgApiLoginSuccess = {
  isSuccess: true,
  message: 'Đăng nhập thành công.',
  result: {
    nhanVien: { id: 9999, maNhanVien: EMPLOYEE_CODE },
    token: {
      token: 'mlg-api-access-token',
      validTo: '2026-10-27T15:00:00Z',
      refreshToken: 'mlg-api-refresh-token',
      refreshTokenExpiryTime: '2026-11-03T15:00:00Z',
    },
  },
}

function setup() {
  const database = createDatabase()
  return { app: createApp(database), database }
}

function targetUrl(input: string | URL | Request): string {
  if (typeof input === 'string') return input
  return input instanceof URL ? input.href : input.url
}

function jsonBody(init?: RequestInit): unknown {
  if (typeof init?.body !== 'string') throw new Error('Expected JSON request body')
  return JSON.parse(init.body) as unknown
}

afterEach(() => {
  delete process.env.MLG_INTERNAL_ADMIN_EMPLOYEE_CODES
  vi.unstubAllGlobals()
})

function stubLoginFetch() {
  return vi.fn((url: string | URL | Request) => {
    const target = targetUrl(url)
    if (target.endsWith('/api/auth/login')) return Promise.resolve(jsonResponse(loginSuccess))
    if (target.endsWith('/api/auth/me')) return Promise.resolve(jsonResponse(profileSuccess))
    if (target.endsWith('/auth/login')) return Promise.resolve(jsonResponse(mlgApiLoginSuccess))
    throw new Error(`Unexpected fetch: ${target}`)
  })
}

describe('Đăng nhập nội bộ qua MLG auth API', () => {
  it('băm MD5, gọi mlgauth, tạo user và cấp phiên ứng dụng', async () => {
    const { app, database } = setup()
    const fetchMock = vi.fn((url: string | URL | Request, init?: RequestInit) => {
      const target = targetUrl(url)
      const headers = (init?.headers ?? {}) as Record<string, string>
      if (target.endsWith('/api/auth/login')) {
        expect(jsonBody(init)).toEqual({
          employeeCode: EMPLOYEE_CODE,
          passwordHash: PASSWORD_HASH,
        })
        expect(headers['X-Client-Device-Id']).toContain('mylan-connect')
        return Promise.resolve(jsonResponse(loginSuccess))
      }
      if (target.endsWith('/auth/login')) {
        expect(jsonBody(init)).toEqual({
          employeeCode: EMPLOYEE_CODE,
          passwordHash: PASSWORD_HASH,
        })
        return Promise.resolve(jsonResponse(mlgApiLoginSuccess))
      }
      if (target.endsWith('/api/auth/me')) {
        expect(headers.Authorization).toBe('Bearer real-access-token')
        return Promise.resolve(jsonResponse(profileSuccess))
      }
      throw new Error(`Unexpected fetch: ${target}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    const response = await request(app)
      .post('/api/auth/internal-login')
      .send({ employeeCode: EMPLOYEE_CODE.toLowerCase(), password: PASSWORD })

    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({
      user: {
        employeeId: EMPLOYEE_CODE,
        fullName: 'Nguyễn Văn Test',
        department: 'IT',
        jobTitle: 'Nhân viên',
        roles: ['EMPLOYEE'],
        completedOnboarding: true,
        avatarUrl: 'data:image/jpeg;base64,/9j/4AAQSkZJRgAB',
      },
    })
    expect((response.body as { token: string }).token).toBeTruthy()
    expect(response.headers['set-cookie']?.[0]).toContain('mylan_refresh=')

    const row = await database.get<Record<string, unknown>>(
      'SELECT * FROM users WHERE employee_id=?',
      [EMPLOYEE_CODE],
    )
    expect(row).toMatchObject({
      full_name: 'Nguyễn Văn Test',
      email: 'mlg00001@mylan.local',
      department: 'IT',
      job_title: 'Nhân viên',
      site: 'MLG',
      avatar_url: 'data:image/jpeg;base64,/9j/4AAQSkZJRgAB',
      avatar_source: 'MLG',
    })
    expect(row?.password_hash).toBe('external:mlgauth')

    const mlgSession = await database.get<Record<string, unknown>>(
      'SELECT * FROM mlg_sessions WHERE user_id=?',
      [String(row?.id)],
    )
    expect(mlgSession).toMatchObject({
      employee_code: EMPLOYEE_CODE,
      mlg_employee_id: 9999,
    })
    expect(mlgSession?.access_token_enc).toBeTruthy()
    expect(mlgSession?.access_token_enc).not.toBe('mlg-api-access-token')
    expect(String(mlgSession?.access_token_enc)).not.toContain('mlg-api-access-token')

    const events = await request(app)
      .get('/api/events')
      .set('Authorization', `Bearer ${(response.body as { token: string }).token}`)
    expect(events.status).toBe(200)
    expect(fetchMock).toHaveBeenCalledTimes(3)
  })

  it('đăng nhập thành công liên tiếp không bị giới hạn bởi bộ đếm thử sai', async () => {
    const { app } = setup()
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string | URL | Request) =>
        Promise.resolve(
          targetUrl(url).endsWith('/api/auth/login')
            ? jsonResponse(loginSuccess)
            : jsonResponse(profileSuccess),
        ),
      ),
    )

    for (let attempt = 0; attempt < 11; attempt += 1) {
      const response = await request(app)
        .post('/api/auth/internal-login')
        .send({ employeeCode: EMPLOYEE_CODE, password: PASSWORD })
      expect(response.status).toBe(200)
    }
  })

  it('giữ role nội bộ đã có khi user đăng nhập lại', async () => {
    const { app, database } = setup()
    await database.run(
      `INSERT INTO users
         (id,employee_id,full_name,email,department,job_title,site,roles,password_hash,
          completed_onboarding,avatar_url,avatar_source)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        'mlg-mlg00001',
        EMPLOYEE_CODE,
        'Tên cũ',
        'mlg00001@mylan.local',
        'IT',
        'Nhân viên',
        'MLG',
        JSON.stringify(['EMPLOYEE', 'MHC_MANAGER']),
        'external:mlgauth',
        1,
        '/uploads/custom-avatar.jpg',
        'CUSTOM',
      ],
    )
    vi.stubGlobal(
      'fetch',
      vi.fn((url: string | URL | Request) =>
        Promise.resolve(
          targetUrl(url).endsWith('/api/auth/login')
            ? jsonResponse(loginSuccess)
            : jsonResponse(profileSuccess),
        ),
      ),
    )

    const response = await request(app)
      .post('/api/auth/internal-login')
      .send({ employeeCode: EMPLOYEE_CODE, password: PASSWORD })

    expect(response.status).toBe(200)
    expect((response.body as { user: { roles: string[]; fullName: string } }).user.roles).toEqual(
      expect.arrayContaining(['EMPLOYEE', 'MHC_MANAGER']),
    )
    expect((response.body as { user: { fullName: string } }).user.fullName).toBe('Nguyễn Văn Test')
    const count = await database.get<{ count: number }>(
      'SELECT COUNT(*) AS count FROM users WHERE employee_id=?',
      [EMPLOYEE_CODE],
    )
    expect(count?.count).toBe(1)
    const stored = await database.get<Record<string, unknown>>(
      'SELECT avatar_url,avatar_source FROM users WHERE employee_id=?',
      [EMPLOYEE_CODE],
    )
    expect(stored).toMatchObject({
      avatar_url: '/uploads/custom-avatar.jpg',
      avatar_source: 'CUSTOM',
    })
  })

  it('PATCH roles của ADMIN có hiệu lực bền vững qua lần đăng nhập nội bộ kế tiếp', async () => {
    const { app, database } = setup()
    process.env.MLG_INTERNAL_ADMIN_EMPLOYEE_CODES = EMPLOYEE_CODE
    vi.stubGlobal('fetch', stubLoginFetch())

    const first = await request(app)
      .post('/api/auth/internal-login')
      .send({ employeeCode: EMPLOYEE_CODE, password: PASSWORD })
    expect(first.status).toBe(200)
    expect((first.body as { user: { roles: string[] } }).user.roles).toEqual(
      expect.arrayContaining(['EMPLOYEE', 'HR', 'ADMIN']),
    )
    const user = await database.get<{ id: string }>('SELECT id FROM users WHERE employee_id=?', [
      EMPLOYEE_CODE,
    ])
    expect(user?.id).toBeTruthy()

    await database.run('UPDATE users SET roles=? WHERE id=?', [
      JSON.stringify(['EMPLOYEE', 'HR', 'MHC_MANAGER', 'ADMIN']),
      'user-hr',
    ])
    const adminLogin = await request(app)
      .post('/api/auth/mock-login')
      .send({ employeeId: 'ML-HR-001' })
    const adminToken = (adminLogin.body as { token: string }).token
    const patch = await request(app)
      .patch(`/api/admin/users/${user?.id}/roles`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roles: ['EMPLOYEE'] })
    expect(patch.status).toBe(200)

    const second = await request(app)
      .post('/api/auth/internal-login')
      .send({ employeeCode: EMPLOYEE_CODE, password: PASSWORD })
    expect(second.status).toBe(200)
    expect((second.body as { user: { roles: string[] } }).user.roles).toEqual(['EMPLOYEE'])
    const stored = await database.get<{ roles: string; roles_override: number }>(
      'SELECT roles,roles_override FROM users WHERE id=?',
      [user?.id],
    )
    expect(JSON.parse(stored?.roles ?? '[]')).toEqual(['EMPLOYEE'])
    expect(Number(stored?.roles_override)).toBe(1)
  })

  it('thu hồi role do env cấp khi mã bị xóa khỏi cấu hình', async () => {
    const { app, database } = setup()
    process.env.MLG_INTERNAL_ADMIN_EMPLOYEE_CODES = EMPLOYEE_CODE
    vi.stubGlobal('fetch', stubLoginFetch())

    const first = await request(app)
      .post('/api/auth/internal-login')
      .send({ employeeCode: EMPLOYEE_CODE, password: PASSWORD })
    expect(first.status).toBe(200)
    expect((first.body as { user: { roles: string[] } }).user.roles).toEqual(
      expect.arrayContaining(['EMPLOYEE', 'HR', 'ADMIN']),
    )

    delete process.env.MLG_INTERNAL_ADMIN_EMPLOYEE_CODES
    const second = await request(app)
      .post('/api/auth/internal-login')
      .send({ employeeCode: EMPLOYEE_CODE, password: PASSWORD })
    expect(second.status).toBe(200)
    expect((second.body as { user: { roles: string[] } }).user.roles).toEqual(['EMPLOYEE'])
    const stored = await database.get<{ env_roles: string | null }>(
      'SELECT env_roles FROM users WHERE employee_id=?',
      [EMPLOYEE_CODE],
    )
    expect(JSON.parse(stored?.env_roles ?? '[]')).toEqual(['EMPLOYEE'])
  })

  it('trả 401 và thông báo gốc khi sai mật khẩu', async () => {
    const { app } = setup()
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          jsonResponse(
            {
              success: false,
              statusCode: 400,
              error: { details: ['Mật khẩu không chính xác.'] },
            },
            400,
          ),
        ),
      ),
    )

    const response = await request(app)
      .post('/api/auth/internal-login')
      .send({ employeeCode: EMPLOYEE_CODE, password: 'sai-mat-khau' })

    expect(response.status).toBe(401)
    expect(response.body).toMatchObject({
      error: 'INVALID_CREDENTIALS',
      message: 'Mật khẩu không chính xác.',
    })
    expect(response.headers['set-cookie']).toBeUndefined()
  })

  it('trả thử thách 2FA rồi tạo phiên sau khi xác thực mã', async () => {
    const { app } = setup()
    const fetchMock = vi.fn((url: string | URL | Request, init?: RequestInit) => {
      const target = targetUrl(url)
      if (target.endsWith('/api/auth/login')) {
        return Promise.resolve(
          jsonResponse({
            success: false,
            requiresTwoFactor: true,
            employeeCode: EMPLOYEE_CODE,
            message: 'Tài khoản đã bật 2FA.',
            entitlements: { mlg: true },
          }),
        )
      }
      if (target.endsWith('/api/auth/2fa-login-verify')) {
        expect(jsonBody(init)).toMatchObject({
          employeeCode: EMPLOYEE_CODE,
          code: '654321',
          passwordHash: PASSWORD_HASH,
          system: 'MLG',
        })
        return Promise.resolve(
          jsonResponse({
            success: true,
            data: {
              tokens: {
                MLG: { accessToken: 'real-access-token', validTo: '2026-10-27T15:00:00+07:00' },
              },
              entitlements: { mlg: true },
            },
          }),
        )
      }
      if (target.endsWith('/api/auth/me')) return Promise.resolve(jsonResponse(profileSuccess))
      throw new Error(`Unexpected fetch: ${target}`)
    })
    vi.stubGlobal('fetch', fetchMock)

    const first = await request(app)
      .post('/api/auth/internal-login')
      .send({ employeeCode: EMPLOYEE_CODE, password: PASSWORD })
    expect(first.status).toBe(200)
    expect(first.body).toMatchObject({
      requiresTwoFactor: true,
      employeeCode: EMPLOYEE_CODE,
      message: 'Tài khoản đã bật 2FA.',
    })
    expect(first.headers['set-cookie']).toBeUndefined()

    const second = await request(app)
      .post('/api/auth/internal-login/2fa')
      .send({ employeeCode: EMPLOYEE_CODE, password: PASSWORD, code: '654321' })
    expect(second.status).toBe(200)
    expect((second.body as { token: string }).token).toBeTruthy()
    expect((second.body as { user: { employeeId: string } }).user.employeeId).toBe(EMPLOYEE_CODE)
    expect(second.headers['set-cookie']?.[0]).toContain('mylan_refresh=')
  })

  it('ánh xạ khóa tài khoản thành 423 kèm thời gian chờ', async () => {
    const { app } = setup()
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          jsonResponse(
            {
              success: false,
              error: { code: 'ACCOUNT_LOCKED', remainingSeconds: 120 },
              message: 'Tài khoản bị tạm khóa.',
            },
            429,
          ),
        ),
      ),
    )

    const response = await request(app)
      .post('/api/auth/internal-login')
      .send({ employeeCode: EMPLOYEE_CODE, password: PASSWORD })

    expect(response.status).toBe(423)
    expect(response.body).toMatchObject({
      error: 'ACCOUNT_LOCKED',
      message: 'Tài khoản bị tạm khóa.',
      remainingSeconds: 120,
    })
    expect(response.headers['retry-after']).toBe('120')
  })

  it('báo lỗi kết nối khi không gọi được mlgauth', async () => {
    const { app } = setup()
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.reject(new Error('network down'))),
    )

    const response = await request(app)
      .post('/api/auth/internal-login')
      .send({ employeeCode: EMPLOYEE_CODE, password: PASSWORD })

    expect(response.status).toBe(504)
    expect(response.body).toMatchObject({ error: 'MLG_UNREACHABLE' })
  })
})
