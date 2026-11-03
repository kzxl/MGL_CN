// @vitest-environment node
import request from 'supertest'
import { describe, expect, it } from 'vitest'

import { createApp } from './app.js'
import { createDatabase } from './db.js'

function setup() {
  const database = createDatabase()
  return { app: createApp(database), database }
}

async function login(app: ReturnType<typeof createApp>, employeeId: string) {
  const response = await request(app).post('/api/auth/mock-login').send({ employeeId })
  return (response.body as { token: string }).token
}

async function userRoles(
  database: ReturnType<typeof createDatabase>,
  userId: string,
): Promise<string[]> {
  const row = await database.get<{ roles: string }>('SELECT roles FROM users WHERE id=?', [userId])
  return JSON.parse(row?.roles ?? '[]') as string[]
}

describe('Quản lý CLB của tôi', () => {
  it('trưởng CLB xem CLB, tạo buổi tập, xem thành viên và điểm danh', async () => {
    const { app } = setup()
    const token = await login(app, 'MLG00033')
    const auth = { Authorization: `Bearer ${token}` }

    const clubs = await request(app).get('/api/my-clubs').set(auth)
    expect(clubs.status).toBe(200)
    expect((clubs.body as { data: Array<{ id: string; name: string }> }).data).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ id: 'cau-long-chien-binh', name: 'CLB Cầu lông Chiến Binh' }),
      ]),
    )

    const created = await request(app)
      .post('/api/my-clubs/cau-long-chien-binh/sessions')
      .set(auth)
      .send({
        title: 'Buổi tập kiểm tra CLB',
        startsAt: '2026-11-10T17:45:00+07:00',
        endsAt: '2026-11-10T19:15:00+07:00',
        location: 'Nhà thi đấu đa năng Mỹ Lan',
        topic: 'Thể lực',
        coach: 'Đỗ Hoàng Minh',
        mhcRequired: true,
      })
    expect(created.status).toBe(201)
    const sessionId = (created.body as { data: { id: string } }).data.id

    const sessions = await request(app)
      .get(
        '/api/my-clubs/cau-long-chien-binh/sessions?from=2026-11-01T00:00:00%2B07:00&to=2026-11-30T23:59:59%2B07:00',
      )
      .set(auth)
    expect(sessions.status).toBe(200)
    expect(
      (sessions.body as { data: Array<{ id: string }> }).data.some(
        (session) => session.id === sessionId,
      ),
    ).toBe(true)

    const members = await request(app).get('/api/my-clubs/cau-long-chien-binh/members').set(auth)
    expect(members.status).toBe(200)
    const memberRows = (members.body as { data: Array<{ employeeId: string }> }).data
    expect(memberRows.length).toBeGreaterThan(0)
    expect(new Set(memberRows.map((member) => member.employeeId)).size).toBe(memberRows.length)
    expect(memberRows.some((member) => member.employeeId === 'MLG00060')).toBe(true)

    const attendance = await request(app)
      .get(`/api/my-clubs/cau-long-chien-binh/sessions/${sessionId}/attendance`)
      .set(auth)
    expect(attendance.status).toBe(200)

    const marked = await request(app)
      .post(`/api/my-clubs/cau-long-chien-binh/sessions/${sessionId}/attendance`)
      .set(auth)
      .send({ employeeId: 'MLG00060', status: 'PRESENT' })
    expect(marked.status).toBe(200)

    const after = await request(app)
      .get(`/api/my-clubs/cau-long-chien-binh/sessions/${sessionId}/attendance`)
      .set(auth)
    expect(
      (
        after.body as {
          data: Array<{ employeeId: string; status: string | null }>
        }
      ).data.find((member) => member.employeeId === 'MLG00060')?.status,
    ).toBe('PRESENT')
  })

  it('trưởng CLB không xem hoặc ghi được lý do sức khỏe', async () => {
    const { app, database } = setup()
    const token = await login(app, 'MLG00033')
    const auth = { Authorization: `Bearer ${token}` }
    const created = await request(app)
      .post('/api/my-clubs/cau-long-chien-binh/sessions')
      .set(auth)
      .send({
        title: 'Buổi tập kiểm tra quyền lý do',
        startsAt: '2026-11-12T17:45:00+07:00',
        endsAt: '2026-11-12T19:15:00+07:00',
        location: 'Nhà thi đấu đa năng Mỹ Lan',
      })
    expect(created.status).toBe(201)
    const sessionId = (created.body as { data: { id: string } }).data.id

    const forbidden = await request(app)
      .post(`/api/my-clubs/cau-long-chien-binh/sessions/${sessionId}/attendance`)
      .set(auth)
      .send({ employeeId: 'MLG00060', status: 'ABSENT', reason: 'Bận khám bệnh' })
    expect(forbidden.status).toBe(403)
    expect((forbidden.body as { error: string }).error).toBe('SENSITIVE_DATA_FORBIDDEN')

    const notWritten = await database.get(
      'SELECT id FROM session_attendance WHERE session_id=? AND user_id=?',
      [sessionId, 'user-mhc-2'],
    )
    expect(notWritten).toBeUndefined()

    await database.run(
      `INSERT INTO session_attendance
       (id,session_id,user_id,status,reason,recorded_by,recorded_at,source)
       VALUES (?,?,?,?,?,?,?,?)`,
      [
        'attendance-leader-reason',
        sessionId,
        'user-mhc-2',
        'ABSENT',
        'Bận công tác',
        'user-hr',
        new Date().toISOString(),
        'MANUAL',
      ],
    )
    const detail = await request(app)
      .get(`/api/my-clubs/cau-long-chien-binh/sessions/${sessionId}/attendance`)
      .set(auth)
    expect(detail.status).toBe(200)
    expect(
      (
        detail.body as {
          data: Array<{ employeeId: string; reason: string | null }>
        }
      ).data.find((member) => member.employeeId === 'MLG00060')?.reason,
    ).toBeNull()
  })

  it('không phải trưởng CLB bị từ chối', async () => {
    const { app } = setup()
    const token = await login(app, 'ML-HR-001')
    const response = await request(app).get('/api/my-clubs').set('Authorization', `Bearer ${token}`)
    expect(response.status).toBe(403)
  })

  it('trưởng CLB không quản lý được CLB khác', async () => {
    const { app } = setup()
    const token = await login(app, 'MLG00033')
    const response = await request(app)
      .post('/api/my-clubs/bong-da/sessions')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Buổi tập không thuộc quyền',
        startsAt: '2026-11-10T17:45:00+07:00',
        endsAt: '2026-11-10T19:15:00+07:00',
        location: 'Sân bóng',
      })
    expect(response.status).toBe(403)
  })

  it('trả meta.hasActiveClubs phân biệt chưa phân công với hệ thống chưa có CLB', async () => {
    const { app, database } = setup()
    const token = await login(app, 'MLG00033')
    const auth = { Authorization: `Bearer ${token}` }

    const active = await request(app).get('/api/my-clubs').set(auth)
    expect(active.status).toBe(200)
    expect((active.body as { data: unknown[] }).data.length).toBeGreaterThan(0)
    expect((active.body as { meta: { hasActiveClubs: boolean } }).meta).toEqual({
      hasActiveClubs: true,
    })

    await database.run("UPDATE clubs SET status='INACTIVE'")
    const empty = await request(app).get('/api/my-clubs').set(auth)
    expect(empty.status).toBe(200)
    expect((empty.body as { data: unknown[] }).data).toEqual([])
    expect((empty.body as { meta: { hasActiveClubs: boolean } }).meta).toEqual({
      hasActiveClubs: false,
    })
  })

  it('thu hồi CLUB_LEADER của trưởng cũ khi đổi hoặc bỏ phân công', async () => {
    const { app, database } = setup()
    await database.run('UPDATE users SET roles=? WHERE id=?', [
      JSON.stringify(['EMPLOYEE', 'ADMIN']),
      'user-hr',
    ])
    const token = await login(app, 'ML-HR-001')
    const auth = { Authorization: `Bearer ${token}` }
    const assign = (clubId: string, userId: string | null) =>
      request(app).patch(`/api/admin/clubs/${clubId}/leader`).set(auth).send({ userId })

    expect((await assign('bong-da', 'user-hr')).status).toBe(200)
    expect(await userRoles(database, 'user-hr')).toContain('CLUB_LEADER')
    expect((await assign('eco-run', 'user-hr')).status).toBe(200)

    expect((await assign('bong-da', 'user-mhc-2')).status).toBe(200)
    // Trưởng cũ vẫn còn CLUB_LEADER vì đang phụ trách eco-run.
    expect(await userRoles(database, 'user-hr')).toContain('CLUB_LEADER')
    expect(await userRoles(database, 'user-mhc-2')).toContain('CLUB_LEADER')

    expect((await assign('eco-run', null)).status).toBe(200)
    expect(await userRoles(database, 'user-hr')).not.toContain('CLUB_LEADER')
    // Token cũ mất quyền ngay ở request kế tiếp.
    expect((await request(app).get('/api/my-clubs').set(auth)).status).toBe(403)

    expect((await assign('bong-da', null)).status).toBe(200)
    expect(await userRoles(database, 'user-mhc-2')).not.toContain('CLUB_LEADER')
  })

  it('ADMIN không tự động quản lý CLB; chỉ quản lý CLB được gán làm trưởng', async () => {
    const { app, database } = setup()
    await database.run('UPDATE users SET roles=? WHERE id=?', [
      JSON.stringify(['EMPLOYEE', 'ADMIN']),
      'user-hr',
    ])
    const token = await login(app, 'ML-HR-001')
    const auth = { Authorization: `Bearer ${token}` }

    expect((await request(app).get('/api/my-clubs').set(auth)).status).toBe(403)

    const assigned = await request(app)
      .patch('/api/admin/clubs/bong-da/leader')
      .set(auth)
      .send({ userId: 'user-hr' })
    expect(assigned.status).toBe(200)
    expect(
      (assigned.body as { data: { leaderUserId: string; leaderName: string } }).data,
    ).toMatchObject({
      leaderUserId: 'user-hr',
      leaderName: 'Trần Thu Hà',
    })
    const user = await database.get<{ roles: string }>('SELECT roles FROM users WHERE id=?', [
      'user-hr',
    ])
    expect(JSON.parse(user?.roles ?? '[]')).toEqual(
      expect.arrayContaining(['ADMIN', 'CLUB_LEADER']),
    )

    const refreshedToken = await login(app, 'ML-HR-001')
    const clubs = await request(app)
      .get('/api/my-clubs')
      .set({ Authorization: `Bearer ${refreshedToken}` })
    expect(clubs.status).toBe(200)
    expect((clubs.body as { data: Array<{ id: string }> }).data.map((club) => club.id)).toEqual([
      'bong-da',
    ])
  })
})
