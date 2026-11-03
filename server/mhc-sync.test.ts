// @vitest-environment node
import { createHash } from 'node:crypto'
import request from 'supertest'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { createApp } from './app.js'
import { createDatabase } from './db.js'
import { syncMhcMember, saveMlgApiSession } from './mlg-mhc-api.js'

const EMPLOYEE_CODE = 'MLG00033'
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
  data: {
    employeeCode: EMPLOYEE_CODE,
    fullName: 'Hàn Thanh Nhân',
    entitlements: { mlg: true, rtvn: false, sali: false },
    tokens: {
      MLG: {
        accessToken: 'mlgauth-access',
        validTo: new Date(Date.now() + 3_600_000).toISOString(),
      },
    },
    isTwoFactorEnabled: false,
  },
}

const profileSuccess = {
  success: true,
  statusCode: 200,
  data: {
    employeeCode: EMPLOYEE_CODE,
    fullName: 'Hàn Thanh Nhân',
    department: 'MDS - Sale',
    position: 'Nhân viên Kinh doanh',
    system: 'MLG',
    menuPermissions: [],
    isTwoFactorEnabled: false,
  },
}

const mlgApiLoginSuccess = {
  isSuccess: true,
  message: 'Đăng nhập thành công.',
  result: {
    nhanVien: { id: 9999, maNhanVien: EMPLOYEE_CODE },
    token: {
      token: 'mlg-api-access',
      validTo: new Date(Date.now() + 3_600_000).toISOString(),
      refreshToken: 'mlg-api-refresh',
      refreshTokenExpiryTime: new Date(Date.now() + 7 * 24 * 3_600_000).toISOString(),
    },
  },
}

type CapturedCall = { url: string; body?: unknown; authorization?: string }

function targetUrl(input: string | URL | Request): string {
  if (typeof input === 'string') return input
  return input instanceof URL ? input.href : input.url
}

function mockFetch(calls: CapturedCall[], options?: { accessToken?: string }) {
  const accessToken = options?.accessToken ?? 'mlg-api-access'
  vi.stubGlobal(
    'fetch',
    vi.fn((input: string | URL | Request, init?: RequestInit) => {
      const url = targetUrl(input)
      const headers = (init?.headers ?? {}) as Record<string, string>
      let body: unknown
      if (typeof init?.body === 'string') body = JSON.parse(init.body)
      calls.push({ url, body, authorization: headers.Authorization })
      if (url.endsWith('/api/auth/login')) {
        expect(body).toEqual({ employeeCode: EMPLOYEE_CODE, passwordHash: PASSWORD_HASH })
        return Promise.resolve(jsonResponse(loginSuccess))
      }
      if (url.endsWith('/api/auth/me')) return Promise.resolve(jsonResponse(profileSuccess))
      if (url.endsWith('/auth/login')) return Promise.resolve(jsonResponse(mlgApiLoginSuccess))
      if (url.endsWith('/auth/refresh-token')) {
        return Promise.resolve(
          jsonResponse({
            isSuccess: true,
            result: {
              token: 'new-access',
              validTo: new Date(Date.now() + 3_600_000).toISOString(),
              refreshToken: 'new-refresh',
              refreshTokenExpiryTime: new Date(Date.now() + 7 * 24 * 3_600_000).toISOString(),
            },
          }),
        )
      }
      if (
        url.endsWith('/hoi-mhc/upsert') ||
        url.endsWith('/lich-ren-luyen-suc-khoe/create') ||
        url.endsWith('/hoi-mhc-vang-hop/create')
      ) {
        expect(headers.Authorization).toBe(`Bearer ${accessToken}`)
        return Promise.resolve(
          jsonResponse({ isSuccess: true, message: 'OK', total: 0, result: [] }),
        )
      }
      throw new Error(`Unexpected fetch: ${url}`)
    }),
  )
}

async function setupLoggedIn(calls: CapturedCall[], options?: { accessToken?: string }) {
  const database = createDatabase()
  const app = createApp(database)
  mockFetch(calls, options)
  const login = await request(app).post('/api/auth/internal-login').send({
    employeeCode: EMPLOYEE_CODE,
    password: PASSWORD,
  })
  expect(login.status).toBe(200)
  return { app, database, token: (login.body as { token: string }).token }
}

beforeEach(() => {
  process.env.MLG_MHC_SYNC_ENABLED = 'true'
})

afterEach(() => {
  delete process.env.MLG_MHC_SYNC_ENABLED
  vi.unstubAllGlobals()
})

describe('MLG MHC sync — token nhân viên lưu server-side', () => {
  it('lưu token mlgapi mã hóa và sync buổi tập ngoài CLB', async () => {
    const calls: CapturedCall[] = []
    const { app, database, token } = await setupLoggedIn(calls)

    const session = await database.get<Record<string, unknown>>(
      'SELECT * FROM mlg_sessions WHERE employee_code=?',
      [EMPLOYEE_CODE],
    )
    expect(session).toMatchObject({ mlg_employee_id: 9999 })
    expect(String(session?.access_token_enc)).not.toContain('mlg-api-access')
    expect(String(session?.refresh_token_enc)).not.toContain('mlg-api-refresh')

    const response = await request(app)
      .post('/api/mhc/training-logs')
      .set('Authorization', `Bearer ${token}`)
      .send({
        trainingDate: '2026-10-26',
        durationMinutes: 35,
        activity: 'Chạy bộ tại nhà',
        location: 'Nhà riêng',
        notes: 'Chạy 5 km',
      })
    expect(response.status).toBe(201)

    const syncCall = calls.find((call) => call.url.endsWith('/lich-ren-luyen-suc-khoe/create'))
    expect(syncCall).toBeDefined()
    expect(syncCall?.authorization).toBe('Bearer mlg-api-access')
    expect(syncCall?.body).toMatchObject({
      idNhanVien: 9999,
      ngay: '2026-10-26T00:00:00+07:00',
    })
    expect(String((syncCall?.body as { ghiChu?: string })?.ghiChu)).toContain('Chạy bộ tại nhà')
    const mapped = await database.get('SELECT * FROM mlg_sync_map WHERE local_type=?', [
      'training_log',
    ])
    expect(mapped).toBeTruthy()
  })

  it('sync báo vắng họp Hội MHC sang HoiMHCVangHop', async () => {
    const calls: CapturedCall[] = []
    const { app, token } = await setupLoggedIn(calls)

    const response = await request(app)
      .post('/api/mhc/meetings/meeting-mhc-2026-10-30/absence')
      .set('Authorization', `Bearer ${token}`)
      .send({ reason: 'Trùng lịch công tác' })
    expect(response.status).toBe(200)

    const syncCall = calls.find((call) => call.url.endsWith('/hoi-mhc-vang-hop/create'))
    expect(syncCall?.body).toMatchObject({
      idNhanVien: 9999,
      ngay: '2026-10-30T17:30:00+07:00',
      lyDo: 'Trùng lịch công tác',
    })
  })

  it('sync hội viên và môn thể thao sang HoiMHC upsert', async () => {
    const calls: CapturedCall[] = []
    const { database } = await setupLoggedIn(calls)
    const result = await syncMhcMember(
      database,
      'user-mhc-1',
      EMPLOYEE_CODE,
      {
        id: 'mhc-1',
        joinedAt: '2026-05-25T08:00:00+07:00',
        leftAt: null,
        reasonIn: 'Viêm gan',
        reasonOut: null,
        sport: 'Đá bóng',
        notes: '22',
      },
      'CLB Cầu lông Chiến Binh',
    )
    expect(result).toBe('synced')
    const syncCall = calls.find((call) => call.url.endsWith('/hoi-mhc/upsert'))
    expect(syncCall?.body).toMatchObject({
      idNhanVien: 9999,
      monTheThao: 'CLB Cầu lông Chiến Binh',
      lyDoVao: 'Viêm gan',
      ghiChu: '22',
    })
  })

  it('tự refresh token mlgapi khi access token hết hạn rồi mới sync', async () => {
    const calls: CapturedCall[] = []
    const { app, database, token } = await setupLoggedIn(calls, { accessToken: 'new-access' })
    await database.run(
      "UPDATE mlg_sessions SET access_expires_at='2020-01-01T00:00:00.000Z' WHERE employee_code=?",
      [EMPLOYEE_CODE],
    )

    const response = await request(app)
      .post('/api/mhc/training-logs')
      .set('Authorization', `Bearer ${token}`)
      .send({ trainingDate: '2026-10-26', durationMinutes: 30, activity: 'Đi bộ' })
    expect(response.status).toBe(201)

    const refreshCall = calls.find((call) => call.url.endsWith('/auth/refresh-token'))
    expect(refreshCall?.body).toEqual({
      token: 'mlg-api-access',
      refreshToken: 'mlg-api-refresh',
    })
    const syncCall = calls.find((call) => call.url.endsWith('/lich-ren-luyen-suc-khoe/create'))
    expect(syncCall?.authorization).toBe('Bearer new-access')
  })

  it('đồng bộ danh sách hội viên thật từ mlgapi về local', async () => {
    const database = createDatabase()
    const app = createApp(database)
    await saveMlgApiSession(database, 'user-hr', {
      accessToken: 'admin-mlg-token',
      refreshToken: 'admin-refresh-token',
      employeeId: 9999,
      employeeCode: 'ML-HR-001',
      accessExpiresAt: new Date(Date.now() + 3_600_000).toISOString(),
    })
    const login = await request(app).post('/api/auth/mock-login').send({
      employeeId: 'ML-HR-001',
    })
    const token = (login.body as { token: string }).token
    await database.run(
      "UPDATE users SET avatar_url='/uploads/custom-mlg00033.jpg',avatar_source='CUSTOM' WHERE id='user-mhc-1'",
    )

    const calls: CapturedCall[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL | Request, init?: RequestInit) => {
        const url = targetUrl(input)
        const headers = (init?.headers ?? {}) as Record<string, string>
        calls.push({ url, authorization: headers.Authorization })
        if (url.includes('/hoi-mhc/tim-kiem')) {
          return Promise.resolve(
            jsonResponse({
              isSuccess: true,
              total: 2,
              result: [
                {
                  idNhanVien: 348,
                  maNhanVien: 'MLG00033',
                  tenNhanVien: 'Hàn Thanh Nhân',
                  ngayVao: '2026-05-25T00:00:00',
                  lyDoVao: 'Viêm gan',
                  monTheThao: 'Đá bóng',
                },
                {
                  idNhanVien: 99999,
                  maNhanVien: 'MLG99999',
                  tenNhanVien: 'Nguyễn Văn Mới',
                  ngayVao: '2026-01-01T00:00:00',
                  monTheThao: 'Chạy bộ',
                },
              ],
            }),
          )
        }
        if (url.includes('/nhan-vien/getMa/MLG00033')) {
          return Promise.resolve(
            jsonResponse({
              isSuccess: true,
              result: {
                id: 348,
                maNhanVien: 'MLG00033',
                tenNhanVien: 'Hàn Thanh Nhân',
                boPhan: 'MDS - Sale',
                chucVu: 'Nhân viên Kinh doanh',
                congTy: 'MLG',
                hinhAnh: '/9j/4AAQSkZJRgAB',
              },
            }),
          )
        }
        if (url.includes('/nhan-vien/getMa/MLG99999')) {
          return Promise.resolve(
            jsonResponse({
              isSuccess: true,
              result: {
                id: 99999,
                maNhanVien: 'MLG99999',
                tenNhanVien: 'Nguyễn Văn Mới',
                boPhan: 'IT',
                chucVu: 'Nhân viên',
                congTy: 'MLG',
                hinhAnh: '/9j/4AAQSkZJRgAB',
              },
            }),
          )
        }
        throw new Error(`Unexpected fetch: ${url}`)
      }),
    )

    const response = await request(app)
      .post('/api/admin/mhc/sync-mlg')
      .set('Authorization', `Bearer ${token}`)
    expect(response.status).toBe(200)
    const responseData = (
      response.body as {
        data: {
          fetched: number
          createdUsers: number
          createdMembers: number
          notInMlg: string[]
        }
      }
    ).data
    expect(responseData).toMatchObject({
      fetched: 2,
      createdUsers: 1,
      createdMembers: 1,
    })
    expect(responseData.notInMlg).toEqual(expect.arrayContaining(['ML-2022-084']))

    const newUser = await database.get<Record<string, unknown>>(
      'SELECT * FROM users WHERE employee_id=?',
      ['MLG99999'],
    )
    expect(newUser).toMatchObject({
      full_name: 'Nguyễn Văn Mới',
      department: 'IT',
      avatar_url: 'data:image/jpeg;base64,/9j/4AAQSkZJRgAB',
      avatar_source: 'MLG',
    })
    const existingUser = await database.get<Record<string, unknown>>(
      'SELECT avatar_url,avatar_source FROM users WHERE id=?',
      ['user-mhc-1'],
    )
    expect(existingUser).toMatchObject({
      avatar_url: '/uploads/custom-mlg00033.jpg',
      avatar_source: 'CUSTOM',
    })
    const newMember = await database.get<Record<string, unknown>>(
      'SELECT * FROM mhc_members WHERE user_id=?',
      [String(newUser?.id)],
    )
    expect(newMember).toMatchObject({ status: 'ACTIVE', sport: 'Chạy bộ' })
    expect(calls.every((call) => call.authorization === 'Bearer admin-mlg-token')).toBe(true)
  })

  it('đồng bộ MLG báo ra hội sẽ kết thúc assignment và dọn membership MHC', async () => {
    const database = createDatabase()
    const app = createApp(database)
    await saveMlgApiSession(database, 'user-hr', {
      accessToken: 'admin-mlg-token',
      refreshToken: 'admin-refresh-token',
      employeeId: 9999,
      employeeCode: 'ML-HR-001',
      accessExpiresAt: new Date(Date.now() + 3_600_000).toISOString(),
    })
    const login = await request(app).post('/api/auth/mock-login').send({
      employeeId: 'ML-HR-001',
    })
    const token = (login.body as { token: string }).token

    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL | Request) => {
        const url = targetUrl(input)
        if (url.includes('/hoi-mhc/tim-kiem')) {
          return Promise.resolve(
            jsonResponse({
              isSuccess: true,
              total: 1,
              result: [
                {
                  idNhanVien: 348,
                  maNhanVien: EMPLOYEE_CODE,
                  tenNhanVien: 'Hàn Thanh Nhân',
                  ngayVao: '2026-05-25T00:00:00',
                  ngayRa: '2026-10-20T00:00:00',
                  lyDoVao: 'Viêm gan',
                  monTheThao: 'Đá bóng',
                },
              ],
            }),
          )
        }
        if (url.includes(`/nhan-vien/getMa/${EMPLOYEE_CODE}`)) {
          return Promise.resolve(
            jsonResponse({
              isSuccess: true,
              result: {
                id: 348,
                maNhanVien: EMPLOYEE_CODE,
                tenNhanVien: 'Hàn Thanh Nhân',
                boPhan: 'MDS - Sale',
                chucVu: 'Nhân viên Kinh doanh',
                congTy: 'MLG',
              },
            }),
          )
        }
        throw new Error(`Unexpected fetch: ${url}`)
      }),
    )

    const response = await request(app)
      .post('/api/admin/mhc/sync-mlg')
      .set('Authorization', `Bearer ${token}`)
    expect(response.status).toBe(200)

    const member = await database.get<{ status: string; left_at: string | null }>(
      'SELECT status,left_at FROM mhc_members WHERE id=?',
      ['mhc-1'],
    )
    expect(member?.status).toBe('LEFT')
    expect(member?.left_at).toBeTruthy()
    expect(
      await database.get(
        'SELECT * FROM mhc_club_assignments WHERE member_id=? AND ended_at IS NULL',
        ['mhc-1'],
      ),
    ).toBeUndefined()
    expect(
      await database.get('SELECT * FROM club_memberships WHERE club_id=? AND user_id=?', [
        'cau-long-chien-binh',
        'user-mhc-1',
      ]),
    ).toBeUndefined()
    expect(
      (
        await database.get<{ member_count: number }>('SELECT member_count FROM clubs WHERE id=?', [
          'cau-long-chien-binh',
        ])
      )?.member_count,
    ).toBe(77)
  })

  it('đồng bộ hội viên dùng đúng id và token của nhân viên đích, không dùng của ADMIN', async () => {
    const database = createDatabase()
    const future = new Date(Date.now() + 3_600_000).toISOString()
    await saveMlgApiSession(database, 'user-hr', {
      accessToken: 'hr-admin-token',
      employeeCode: 'ML-HR-001',
      employeeId: 9999,
      accessExpiresAt: future,
    })
    await saveMlgApiSession(database, 'user-mhc-1', {
      accessToken: 'mhc-employee-token',
      employeeCode: EMPLOYEE_CODE,
      accessExpiresAt: future,
    })
    const calls: CapturedCall[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL | Request, init?: RequestInit) => {
        const url = targetUrl(input)
        const headers = (init?.headers ?? {}) as Record<string, string>
        const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined
        calls.push({ url, body, authorization: headers.Authorization })
        if (url.endsWith(`/nhan-vien/getMa/${EMPLOYEE_CODE}`))
          return Promise.resolve(
            jsonResponse({
              isSuccess: true,
              result: { id: 348, maNhanVien: EMPLOYEE_CODE, tenNhanVien: 'Hàn Thanh Nhân' },
            }),
          )
        if (url.endsWith('/hoi-mhc/upsert'))
          return Promise.resolve(jsonResponse({ isSuccess: true, result: [] }))
        throw new Error(`Unexpected fetch: ${url}`)
      }),
    )
    const member = {
      id: 'mhc-1',
      joinedAt: '2026-05-25T08:00:00+07:00',
      leftAt: null,
      reasonIn: 'Viêm gan',
      reasonOut: null,
      sport: 'Đá bóng',
      notes: '22',
    }

    expect(await syncMhcMember(database, 'user-hr', EMPLOYEE_CODE, member)).toBe('synced')
    const firstUpsert = calls.find((call) => call.url.endsWith('/hoi-mhc/upsert'))
    expect(firstUpsert?.authorization).toBe('Bearer mhc-employee-token')
    expect(firstUpsert?.body).toMatchObject({ idNhanVien: 348 })
    const getMaCalls = () => calls.filter((call) => call.url.includes('/nhan-vien/getMa/'))
    expect(getMaCalls()).toHaveLength(1)
    expect(getMaCalls()[0]?.authorization).toBe('Bearer mhc-employee-token')

    expect(await syncMhcMember(database, 'user-hr', EMPLOYEE_CODE, member)).toBe('synced')
    // Lần hai lấy id từ mlg_sync_map, không gọi lại getMa.
    expect(getMaCalls()).toHaveLength(1)
    expect(calls.filter((call) => call.url.endsWith('/hoi-mhc/upsert'))).toHaveLength(2)

    const hrSession = await database.get<{ mlg_employee_id: number }>(
      'SELECT mlg_employee_id FROM mlg_sessions WHERE user_id=?',
      ['user-hr'],
    )
    expect(hrSession?.mlg_employee_id).toBe(9999)
    const mapped = await database.get<{ mlg_id: string }>(
      'SELECT mlg_id FROM mlg_sync_map WHERE local_type=? AND local_id=?',
      ['mlg_employee', EMPLOYEE_CODE],
    )
    expect(mapped?.mlg_id).toBe('348')
  })

  it('PATCH hội viên dùng token của hội viên và bỏ qua khi hội viên chưa có phiên MLG', async () => {
    const database = createDatabase()
    const app = createApp(database)
    await saveMlgApiSession(database, 'user-mhc-1', {
      accessToken: 'mhc-employee-token',
      employeeCode: EMPLOYEE_CODE,
      accessExpiresAt: new Date(Date.now() + 3_600_000).toISOString(),
    })
    const login = await request(app).post('/api/auth/mock-login').send({
      employeeId: 'ML-HR-001',
    })
    const token = (login.body as { token: string }).token

    const calls: CapturedCall[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL | Request, init?: RequestInit) => {
        const url = targetUrl(input)
        const headers = (init?.headers ?? {}) as Record<string, string>
        const body: unknown = typeof init?.body === 'string' ? JSON.parse(init.body) : undefined
        calls.push({ url, body, authorization: headers.Authorization })
        if (url.endsWith(`/nhan-vien/getMa/${EMPLOYEE_CODE}`))
          return Promise.resolve(
            jsonResponse({ isSuccess: true, result: { id: 348, maNhanVien: EMPLOYEE_CODE } }),
          )
        if (url.endsWith('/hoi-mhc/upsert'))
          return Promise.resolve(jsonResponse({ isSuccess: true, result: [] }))
        throw new Error(`Unexpected fetch: ${url}`)
      }),
    )

    const updated = await request(app)
      .patch('/api/admin/mhc/members/mhc-1')
      .set('Authorization', `Bearer ${token}`)
      .send({ notes: 'Cập nhật từ quản trị' })
    expect(updated.status).toBe(200)
    const upsert = calls.find((call) => call.url.endsWith('/hoi-mhc/upsert'))
    expect(upsert?.authorization).toBe('Bearer mhc-employee-token')
    expect(upsert?.body).toMatchObject({ idNhanVien: 348 })

    await database.run('DELETE FROM mlg_sessions WHERE user_id=?', ['user-mhc-1'])
    await database.run('DELETE FROM mlg_sync_map WHERE local_type=?', ['mlg_employee'])
    const before = calls.length
    const skipped = await request(app)
      .patch('/api/admin/mhc/members/mhc-1')
      .set('Authorization', `Bearer ${token}`)
      .send({ notes: 'Hội viên chưa đăng nhập MLG' })
    expect(skipped.status).toBe(200)
    expect(calls.length).toBe(before)
  })

  it('từ chối khi getMa trả mã nhân viên khác và không upsert', async () => {
    const database = createDatabase()
    await saveMlgApiSession(database, 'user-mhc-1', {
      accessToken: 'mhc-employee-token',
      employeeCode: EMPLOYEE_CODE,
      accessExpiresAt: new Date(Date.now() + 3_600_000).toISOString(),
    })
    const calls: CapturedCall[] = []
    vi.stubGlobal(
      'fetch',
      vi.fn((input: string | URL | Request) => {
        const url = targetUrl(input)
        calls.push({ url })
        if (url.endsWith(`/nhan-vien/getMa/${EMPLOYEE_CODE}`))
          return Promise.resolve(
            jsonResponse({
              isSuccess: true,
              result: { id: 348, maNhanVien: 'MLG99999' },
            }),
          )
        throw new Error(`Unexpected fetch: ${url}`)
      }),
    )

    await expect(
      syncMhcMember(database, 'user-hr', EMPLOYEE_CODE, {
        id: 'mhc-1',
        joinedAt: '2026-05-25T08:00:00+07:00',
        leftAt: null,
        reasonIn: null,
        reasonOut: null,
        sport: null,
        notes: null,
      }),
    ).rejects.toMatchObject({ code: 'MLG_EMPLOYEE_MISMATCH', status: 502 })
    expect(calls.some((call) => call.url.endsWith('/hoi-mhc/upsert'))).toBe(false)
    expect(
      await database.get('SELECT * FROM mlg_sync_map WHERE local_type=?', ['mlg_employee']),
    ).toBeUndefined()
  })
})
