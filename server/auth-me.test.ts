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

describe('GET /api/auth/me', () => {
  it('trả đúng hồ sơ người dùng hiện tại', async () => {
    const { app } = setup()
    const token = await login(app, 'MLG00033')

    const response = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`)
    expect(response.status).toBe(200)
    expect((response.body as { user: Record<string, unknown> }).user).toMatchObject({
      id: 'user-mhc-1',
      employeeId: 'MLG00033',
      fullName: 'Hàn Thanh Nhân',
      department: 'MDS - Sale',
      jobTitle: 'Nhân viên Kinh doanh',
      site: 'KCN Long Đức, Trà Vinh',
      roles: ['EMPLOYEE', 'CLUB_LEADER'],
      completedOnboarding: true,
    })
    expect((response.body as { user: Record<string, unknown> }).user).not.toHaveProperty(
      'password_hash',
    )
  })

  it('đọc roles mới nhất từ database với token cũ', async () => {
    const { app, database } = setup()
    const token = await login(app, 'MLG00033')
    await database.run('UPDATE users SET roles=? WHERE id=?', [
      JSON.stringify(['EMPLOYEE']),
      'user-mhc-1',
    ])

    const response = await request(app).get('/api/auth/me').set('Authorization', `Bearer ${token}`)
    expect(response.status).toBe(200)
    expect((response.body as { user: { roles: string[] } }).user.roles).toEqual(['EMPLOYEE'])
  })

  it('trả 401 khi thiếu hoặc dùng token không hợp lệ', async () => {
    const { app } = setup()
    expect((await request(app).get('/api/auth/me')).status).toBe(401)
    expect(
      (await request(app).get('/api/auth/me').set('Authorization', 'Bearer token-khong-hop-le'))
        .status,
    ).toBe(401)
  })
})
