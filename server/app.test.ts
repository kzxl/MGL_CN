// @vitest-environment node
import request from 'supertest'
import { describe, expect, it } from 'vitest'
import { createApp } from './app.js'
import { createDatabase } from './db.js'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'

function setup() {
  const database = createDatabase()
  return { app: createApp(database), database }
}
async function login(app: ReturnType<typeof createApp>, employeeId: string) {
  const response = await request(app).post('/api/auth/mock-login').send({ employeeId })
  return (response.body as { token: string }).token
}

describe('Mỹ Lan Connect API', () => {
  it('trả health check', async () => {
    const { app } = setup()
    const response = await request(app).get('/api/health')
    expect(response.status).toBe(200)
    expect((response.body as { status: string }).status).toBe('ok')
  })
  it('xác nhận database sẵn sàng và đúng schema', async () => {
    const { app } = setup()
    const response = await request(app).get('/api/health/ready')
    expect(response.status).toBe(200)
    expect(response.body).toMatchObject({ status: 'ready', database: 'ok', schemaVersion: 4 })
  })
  it('yêu cầu token cho dữ liệu nội bộ', async () => {
    const { app } = setup()
    expect((await request(app).get('/api/events')).status).toBe(401)
  })
  it('đăng nhập mock và đọc sự kiện', async () => {
    const { app } = setup()
    const token = await login(app, 'ML-2022-084')
    const response = await request(app).get('/api/events').set('Authorization', `Bearer ${token}`)
    expect(response.status).toBe(200)
    expect((response.body as { data: unknown[] }).data).toHaveLength(2)
  })
  it('xoay refresh token và vô hiệu hóa session khi đăng xuất', async () => {
    const { app } = setup()
    const loginResponse = await request(app)
      .post('/api/auth/mock-login')
      .send({ employeeId: 'ML-2022-084' })
    const refreshCookie = loginResponse.headers['set-cookie']?.[0]
    expect(refreshCookie).toContain('mylan_refresh=')
    expect(refreshCookie).toContain('HttpOnly')

    const refreshed = await request(app).post('/api/auth/refresh').set('Cookie', refreshCookie)
    expect(refreshed.status).toBe(200)
    expect((refreshed.body as { token: string }).token).toBeTruthy()
    const rotatedCookie = refreshed.headers['set-cookie']?.[0]

    expect((await request(app).post('/api/auth/refresh').set('Cookie', refreshCookie)).status).toBe(
      401,
    )
    expect((await request(app).post('/api/auth/logout').set('Cookie', rotatedCookie)).status).toBe(
      204,
    )
    expect((await request(app).post('/api/auth/refresh').set('Cookie', rotatedCookie)).status).toBe(
      401,
    )
  })
  it('giới hạn số lần thử OTP', async () => {
    const { app } = setup()
    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect(
        (
          await request(app)
            .post('/api/auth/verify-otp')
            .send({ employeeId: 'ML-2022-084', otp: '000000' })
        ).status,
      ).toBe(401)
    }
    const limited = await request(app)
      .post('/api/auth/verify-otp')
      .send({ employeeId: 'ML-2022-084', otp: '000000' })
    expect(limited.status).toBe(429)
    expect(limited.headers['retry-after']).toBeTruthy()
  })
  it('chặn nhân viên tạo sự kiện', async () => {
    const { app } = setup()
    const token = await login(app, 'ML-2022-084')
    const response = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({})
    expect(response.status).toBe(403)
  })
  it('HR tạo sự kiện và duyệt yêu cầu', async () => {
    const { app } = setup()
    const token = await login(app, 'ML-HR-001')
    const created = await request(app)
      .post('/api/events')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Ngày hội sáng tạo Mỹ Lan 2026',
        category: 'CULTURE',
        startAt: '2026-11-20T08:00:00+07:00',
        endAt: '2026-11-20T17:00:00+07:00',
        location: 'Tòa Innovation',
        capacity: 200,
        description: 'Ngày hội chia sẻ các sáng kiến nội bộ nổi bật.',
        status: 'PUBLISHED',
      })
    expect(created.status).toBe(201)
    const approved = await request(app)
      .patch('/api/admin/approvals/approval-club-chess')
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'APPROVED' })
    expect(approved.status).toBe(200)
    expect((approved.body as { data: { status: string } }).data.status).toBe('APPROVED')
  })
  it('không cho đăng ký sự kiện hai lần', async () => {
    const { app } = setup()
    const token = await login(app, 'ML-2022-084')
    const first = await request(app)
      .post('/api/events/api-cau-long-2026/register')
      .set('Authorization', `Bearer ${token}`)
    const second = await request(app)
      .post('/api/events/api-cau-long-2026/register')
      .set('Authorization', `Bearer ${token}`)
    expect(first.status).toBe(201)
    expect(second.status).toBe(409)
  })

  it('cho đăng ký lại sau khi đã hủy', async () => {
    const { app } = setup()
    const token = await login(app, 'ML-2022-084')
    const auth = { Authorization: `Bearer ${token}` }
    const first = await request(app).post('/api/events/api-cau-long-2026/register').set(auth)
    const registrationId = (first.body as { data: { id: string } }).data.id

    expect(
      (await request(app).delete(`/api/registrations/${registrationId}`).set(auth)).status,
    ).toBe(200)

    const registeredAgain = await request(app)
      .post('/api/events/api-cau-long-2026/register')
      .set(auth)
    expect(registeredAgain.status).toBe(201)
    expect(registeredAgain.body).toMatchObject({
      data: { id: registrationId, status: 'REGISTERED' },
    })
  })

  it('xác thực OTP và cho phép hủy đăng ký của chính mình', async () => {
    const { app } = setup()
    expect(
      (await request(app).post('/api/auth/request-otp').send({ employeeId: 'ML-2022-084' })).status,
    ).toBe(204)
    const verified = await request(app)
      .post('/api/auth/verify-otp')
      .send({ employeeId: 'ML-2022-084', otp: '202626' })
    const token = (verified.body as { token: string }).token
    const registered = await request(app)
      .post('/api/events/api-ai-workshop-2026/register')
      .set('Authorization', `Bearer ${token}`)
    const registrationId = (registered.body as { data: { id: string } }).data.id
    const cancelled = await request(app)
      .delete(`/api/registrations/${registrationId}`)
      .set('Authorization', `Bearer ${token}`)
    expect(cancelled.status).toBe(200)
    expect((cancelled.body as { data: { status: string } }).data.status).toBe('CANCELLED')
  })

  it('đồng bộ CLB, cộng đồng, thông báo và lời cảm ơn', async () => {
    const { app } = setup()
    const token = await login(app, 'ML-2022-084')
    const auth = { Authorization: `Bearer ${token}` }
    const clubs = await request(app).get('/api/clubs').set(auth)
    expect(clubs.status).toBe(200)
    expect((clubs.body as { data: unknown[] }).data).toHaveLength(2)
    expect((await request(app).post('/api/clubs/sach-tra/membership').set(auth)).status).toBe(200)

    const created = await request(app).post('/api/community/posts').set(auth).send({
      authorName: 'Nguyễn Minh Anh',
      authorDepartment: 'Chuyển đổi số',
      content: 'Một ngày làm việc nhiều năng lượng.',
    })
    expect(created.status).toBe(201)
    const postId = (created.body as { data: { id: string } }).data.id
    await request(app).post(`/api/community/posts/${postId}/like`).set(auth)
    await request(app)
      .post(`/api/community/posts/${postId}/comments`)
      .set(auth)
      .send({ authorName: 'Minh Anh', content: 'Cảm ơn mọi người!' })
    const posts = await request(app).get('/api/community/posts').set(auth)
    expect(
      (
        posts.body as { data: Array<{ id: string; like_count: number; comment_count: number }> }
      ).data.find((item) => item.id === postId),
    ).toMatchObject({ like_count: 1, comment_count: 1 })

    const notifications = await request(app).get('/api/notifications').set(auth)
    expect((notifications.body as { data: unknown[] }).data.length).toBeGreaterThan(0)
    expect((await request(app).patch('/api/notifications/read-all').set(auth)).status).toBe(204)
    expect(
      (
        await request(app).post('/api/appreciations').set(auth).send({
          fromName: 'Minh Anh',
          toEmployeeId: 'ML-2022-084',
          toName: 'Nguyễn Minh Anh',
          message: 'Cảm ơn vì đã hỗ trợ.',
          value: 'Tận tâm',
        })
      ).status,
    ).toBe(201)
  })

  it('HR đọc và lưu cài đặt quản trị qua API', async () => {
    const { app } = setup()
    const token = await login(app, 'ML-HR-001')
    const auth = { Authorization: `Bearer ${token}` }
    expect((await request(app).get('/api/admin/settings').set(auth)).status).toBe(200)
    const saved = await request(app).put('/api/admin/settings').set(auth).send({
      emailNotifications: false,
      approvalDigest: true,
      automaticCheckin: true,
      requireTwoApprovers: true,
    })
    expect(saved.status).toBe(200)
  })

  it('HR upload ảnh hợp lệ và từ chối file không phải ảnh', async () => {
    const directory = mkdtempSync(path.join(tmpdir(), 'mylan-upload-'))
    process.env.UPLOAD_DIR = directory
    try {
      const { app } = setup()
      const token = await login(app, 'ML-HR-001')
      const valid = await request(app)
        .post('/api/admin/uploads/images')
        .set('Authorization', `Bearer ${token}`)
        .attach('image', Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0]), {
          filename: 'cover.png',
          contentType: 'image/png',
        })
      expect(valid.status).toBe(201)
      expect((valid.body as { data: { url: string } }).data.url).toMatch(/^\/uploads\//)
      const invalid = await request(app)
        .post('/api/admin/uploads/images')
        .set('Authorization', `Bearer ${token}`)
        .attach('image', Buffer.from('text'), { filename: 'note.txt', contentType: 'text/plain' })
      expect(invalid.status).toBe(400)
      const spoofed = await request(app)
        .post('/api/admin/uploads/images')
        .set('Authorization', `Bearer ${token}`)
        .attach('image', Buffer.from('not-really-an-image'), {
          filename: 'spoofed.png',
          contentType: 'image/png',
        })
      expect(spoofed.status).toBe(400)
    } finally {
      delete process.env.UPLOAD_DIR
      rmSync(directory, { recursive: true, force: true })
    }
  })

  it('tìm kiếm toàn cục trả về sự kiện, CLB, bài viết và đồng nghiệp', async () => {
    const { app } = setup()
    const token = await login(app, 'ML-2022-084')
    const auth = { Authorization: `Bearer ${token}` }

    const activities = await request(app).get('/api/search?q=cầu').set(auth)
    expect(activities.status).toBe(200)
    const activityData = (
      activities.body as {
        data: {
          events: Array<{ id: string }>
          clubs: Array<{ id: string }>
        }
      }
    ).data
    expect(activityData.events.some((item) => item.id === 'api-cau-long-2026')).toBe(true)
    expect(activityData.clubs.some((item) => item.id === 'cau-long-chien-binh')).toBe(true)

    const postResults = await request(app).get('/api/search?q=rừng').set(auth)
    expect(
      (postResults.body as { data: { posts: Array<{ id: string }> } }).data.posts.some(
        (item) => item.id === 'post-green',
      ),
    ).toBe(true)

    const people = await request(app).get('/api/search?q=trần thu').set(auth)
    const peopleData = (
      people.body as {
        data: { people: Array<{ employee_id: string }> }
      }
    ).data.people
    expect(peopleData.some((item) => item.employee_id === 'ML-HR-001')).toBe(true)
    expect(peopleData.some((item) => item.employee_id === 'ML-2022-084')).toBe(false)

    expect((await request(app).get('/api/search').set(auth)).body).toMatchObject({
      data: { events: [], clubs: [], posts: [], people: [] },
    })
  })

  it('trả danh bạ đồng nghiệp, loại tài khoản hiện tại', async () => {
    const { app } = setup()
    const token = await login(app, 'ML-2022-084')
    const auth = { Authorization: `Bearer ${token}` }
    const response = await request(app).get('/api/users/colleagues?q=Trần').set(auth)
    expect(response.status).toBe(200)
    const data = (
      response.body as {
        data: Array<{ employee_id: string }>
      }
    ).data
    expect(data.some((item) => item.employee_id === 'ML-HR-001')).toBe(true)
    expect(data.some((item) => item.employee_id === 'ML-2022-084')).toBe(false)
  })

  it('lưu onboarding và tự động ghi danh CLB được chọn', async () => {
    const { app } = setup()
    const token = await login(app, 'ML-2022-084')
    const auth = { Authorization: `Bearer ${token}` }
    const saved = await request(app)
      .post('/api/auth/onboarding')
      .set(auth)
      .send({
        interests: ['Sách & Trà', 'Cầu lông & Thể thao', 'AI & Công nghệ'],
        timeSlots: ['Sau giờ làm'],
        communitySuggestions: ['club-cau-long'],
        notifications: {
          eventReminders: true,
          clubUpdates: true,
          appreciationFromColleagues: true,
          syncTeamsCalendar: false,
        },
      })
    expect(saved.status).toBe(200)
    expect(saved.body).toMatchObject({
      data: { completedOnboarding: true, joinedClubIds: ['cau-long-chien-binh'] },
    })

    const clubs = await request(app).get('/api/clubs').set(auth)
    expect(
      (clubs.body as { data: Array<{ id: string; is_joined: number }> }).data.find(
        (club) => club.id === 'cau-long-chien-binh',
      )?.is_joined,
    ).toBe(1)

    const relogin = await request(app)
      .post('/api/auth/mock-login')
      .send({ employeeId: 'ML-2022-084' })
    expect(
      (relogin.body as { user: { completedOnboarding: boolean } }).user.completedOnboarding,
    ).toBe(true)
  })

  it('HR check-in vé qua mã QR và chặn quét trùng', async () => {
    const { app } = setup()
    const employeeToken = await login(app, 'ML-2022-084')
    const hrToken = await login(app, 'ML-HR-001')
    const registered = await request(app)
      .post('/api/events/api-cau-long-2026/register')
      .set('Authorization', `Bearer ${employeeToken}`)
    const registrationId = (registered.body as { data: { id: string } }).data.id

    expect(
      (
        await request(app)
          .post('/api/admin/checkin')
          .set('Authorization', `Bearer ${employeeToken}`)
          .send({ code: registrationId })
      ).status,
    ).toBe(403)

    const checkedIn = await request(app)
      .post('/api/admin/checkin')
      .set('Authorization', `Bearer ${hrToken}`)
      .send({ code: `mylan-connect://ticket/${registrationId}` })
    expect(checkedIn.status).toBe(200)
    expect(checkedIn.body).toMatchObject({
      data: {
        status: 'CHECKED_IN',
        attendee: { employeeId: 'ML-2022-084' },
        event: { id: 'api-cau-long-2026' },
      },
    })

    const duplicate = await request(app)
      .post(`/api/registrations/${registrationId}/checkin`)
      .set('Authorization', `Bearer ${hrToken}`)
    expect(duplicate.status).toBe(409)
    expect((duplicate.body as { error: string }).error).toBe('ALREADY_CHECKED_IN')

    const mine = await request(app)
      .get('/api/registrations/me')
      .set('Authorization', `Bearer ${employeeToken}`)
    expect(
      (mine.body as { data: Array<{ id: string; status: string }> }).data.find(
        (item) => item.id === registrationId,
      )?.status,
    ).toBe('CHECKED_IN')

    expect(
      (
        await request(app)
          .post('/api/admin/checkin')
          .set('Authorization', `Bearer ${hrToken}`)
          .send({ code: 'khong-ton-tai' })
      ).status,
    ).toBe(404)
  })

  it('HR đọc metrics và xuất báo cáo CSV, nhân viên bị chặn', async () => {
    const { app } = setup()
    const hrToken = await login(app, 'ML-HR-001')
    const employeeToken = await login(app, 'ML-2022-084')
    const auth = { Authorization: `Bearer ${hrToken}` }

    const metrics = await request(app).get('/api/admin/metrics').set(auth)
    expect(metrics.status).toBe(200)
    expect(metrics.body).toMatchObject({
      data: {
        events: { total: 2 },
        clubs: { active: 2 },
      },
    })
    expect((metrics.body as { data: { weeklyTrend: unknown[] } }).data.weeklyTrend).toHaveLength(8)

    const report = await request(app).get('/api/admin/reports').set(auth)
    expect(report.status).toBe(200)
    expect(
      (report.body as { data: { categories: unknown[] } }).data.categories.length,
    ).toBeGreaterThan(0)

    const exported = await request(app).get('/api/admin/reports/export').set(auth)
    expect(exported.status).toBe(200)
    expect(exported.headers['content-type']).toContain('text/csv')
    expect(exported.text).toContain('Báo cáo gắn kết Mỹ Lan Connect')

    expect(
      (await request(app).get('/api/admin/metrics').set('Authorization', `Bearer ${employeeToken}`))
        .status,
    ).toBe(403)
  })

  it('chặn đăng nhập mock trong production trừ khi được bật rõ ràng', async () => {
    const previousNodeEnv = process.env.NODE_ENV
    const previousAllow = process.env.ALLOW_MOCK_LOGIN
    try {
      process.env.NODE_ENV = 'production'
      delete process.env.ALLOW_MOCK_LOGIN
      const blocked = await request(setup().app)
        .post('/api/auth/mock-login')
        .send({ employeeId: 'ML-2022-084' })
      expect(blocked.status).toBe(404)
      expect((blocked.body as { error: string }).error).toBe('AUTH_METHOD_DISABLED')

      process.env.ALLOW_MOCK_LOGIN = 'true'
      const allowed = await request(setup().app)
        .post('/api/auth/mock-login')
        .send({ employeeId: 'ML-2022-084' })
      expect(allowed.status).toBe(200)
    } finally {
      if (previousNodeEnv === undefined) delete process.env.NODE_ENV
      else process.env.NODE_ENV = previousNodeEnv
      if (previousAllow === undefined) delete process.env.ALLOW_MOCK_LOGIN
      else process.env.ALLOW_MOCK_LOGIN = previousAllow
    }
  })

  it('báo trạng thái SSO và chuyển hướng khi chưa cấu hình Microsoft', async () => {
    const { app } = setup()
    const status = await request(app).get('/api/auth/microsoft/status')
    expect(status.body).toMatchObject({ data: { configured: false } })
    const started = await request(app).get('/api/auth/microsoft/start')
    expect(started.status).toBe(302)
    expect(started.headers.location).toContain('/login?sso=not_configured')
  })
})
