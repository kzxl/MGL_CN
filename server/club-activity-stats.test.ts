// @vitest-environment node
import request from 'supertest'
import { describe, expect, it } from 'vitest'

import { createApp } from './app.js'
import { createDatabase } from './db.js'

type LoginBody = { token: string }
type StatsBody = {
  data: {
    totals: { clubs: number; sessions: number; attendanceRecords: number }
    topClubs: Array<{ id: string; activityScore: number }>
    categories: Array<{ category: string; sessionCount: number }>
    monthly: Array<{ month: string; sessions: number }>
    tournaments: { sportsFestival: number; folkGames: number }
    recommendation: { kind: string; reasons: string[] }
  }
}

async function login(app: ReturnType<typeof createApp>, employeeId: string) {
  const response = await request(app).post('/api/auth/mock-login').send({ employeeId })
  return (response.body as LoginBody).token
}

describe('Thống kê hoạt động CLB', () => {
  it('HR xem được số liệu hoạt động và gợi ý loại hình tổ chức', async () => {
    const app = createApp(createDatabase())
    const token = await login(app, 'ML-HR-001')
    const response = await request(app)
      .get(
        '/api/admin/club-activity-stats?from=2026-01-01T00:00:00.000Z&to=2026-12-31T23:59:59.000Z',
      )
      .set('Authorization', `Bearer ${token}`)

    expect(response.status).toBe(200)
    const data = (response.body as StatsBody).data
    expect(data.totals.clubs).toBeGreaterThan(0)
    expect(data.totals.sessions).toBeGreaterThan(0)
    expect(data.topClubs.length).toBeGreaterThan(0)
    expect(data.topClubs[0]?.activityScore).toBeGreaterThan(0)
    expect(data.categories.some((category) => category.category === 'SPORT')).toBe(true)
    expect(data.monthly.length).toBeGreaterThan(0)
    expect(['SPORTS_FESTIVAL', 'FOLK_GAMES']).toContain(data.recommendation.kind)
    expect(data.recommendation.reasons.length).toBeGreaterThan(0)
  })

  it('nhân viên thường xem được thống kê công khai', async () => {
    const app = createApp(createDatabase())
    const token = await login(app, 'ML-2022-084')
    const response = await request(app)
      .get('/api/club-activity-stats?from=2026-01-01T00:00:00.000Z&to=2026-12-31T23:59:59.000Z')
      .set('Authorization', `Bearer ${token}`)

    expect(response.status).toBe(200)
    const data = (response.body as StatsBody).data
    expect(data.totals.clubs).toBeGreaterThan(0)
    expect(data.topClubs.length).toBeGreaterThan(0)
    expect(data.recommendation.reasons.length).toBeGreaterThan(0)
  })

  it('nhân viên thường không vào được endpoint quản trị', async () => {
    const app = createApp(createDatabase())
    const token = await login(app, 'ML-2022-084')
    const response = await request(app)
      .get(
        '/api/admin/club-activity-stats?from=2026-01-01T00:00:00.000Z&to=2026-12-31T23:59:59.000Z',
      )
      .set('Authorization', `Bearer ${token}`)
    expect(response.status).toBe(403)
  })

  it('yêu cầu đăng nhập với endpoint công khai', async () => {
    const app = createApp(createDatabase())
    const response = await request(app).get('/api/club-activity-stats')
    expect(response.status).toBe(401)
  })
})
