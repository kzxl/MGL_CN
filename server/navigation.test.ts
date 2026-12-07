// @vitest-environment node
import request from 'supertest'
import { describe, expect, it } from 'vitest'

import { createApp } from './app.js'
import { createDatabase } from './db.js'

type LoginBody = { token: string }
type NavigationBody = { data: Array<{ key: string; visible: boolean }> }

async function login(app: ReturnType<typeof createApp>, employeeId: string) {
  const response = await request(app).post('/api/auth/mock-login').send({ employeeId })
  return (response.body as LoginBody).token
}

describe('Cấu hình điều hướng nhân viên', () => {
  it('mặc định ẩn MLG Chat, HR có thể bật và đổi thứ tự', async () => {
    const app = createApp(createDatabase())
    const employee = await login(app, 'ML-2022-084')
    const hr = await login(app, 'ML-HR-001')

    const initial = await request(app)
      .get('/api/navigation')
      .set('Authorization', `Bearer ${employee}`)
    expect(initial.status).toBe(200)
    const initialItems = (initial.body as NavigationBody).data
    expect(initialItems[0]?.key).toBe('home')
    expect(initialItems.find((item) => item.key === 'chat')?.visible).toBe(false)

    const forbidden = await request(app)
      .put('/api/admin/navigation')
      .set('Authorization', `Bearer ${employee}`)
      .send({ items: initialItems })
    expect(forbidden.status).toBe(403)

    const reordered = [
      { key: 'chat', visible: true },
      ...initialItems
        .filter((item) => item.key !== 'chat')
        .map((item) => ({ key: item.key, visible: item.visible })),
    ]
    const saved = await request(app)
      .put('/api/admin/navigation')
      .set('Authorization', `Bearer ${hr}`)
      .send({ items: reordered })
    expect(saved.status).toBe(200)
    expect((saved.body as NavigationBody).data[0]).toEqual({ key: 'chat', visible: true })

    const refreshed = await request(app)
      .get('/api/navigation')
      .set('Authorization', `Bearer ${employee}`)
    expect((refreshed.body as NavigationBody).data[0]).toEqual({ key: 'chat', visible: true })
  })

  it('từ chối key danh mục không tồn tại', async () => {
    const app = createApp(createDatabase())
    const hr = await login(app, 'ML-HR-001')
    const response = await request(app)
      .put('/api/admin/navigation')
      .set('Authorization', `Bearer ${hr}`)
      .send({ items: [{ key: 'not-a-real-item', visible: true }] })
    expect(response.status).toBe(400)
    expect((response.body as { error: string }).error).toBe('UNKNOWN_NAV_KEY')
  })
})
