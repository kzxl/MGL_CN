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

describe('Phân quyền tài khoản', () => {
  it('HR xem được danh sách nhưng không được sửa vai trò', async () => {
    const { app } = setup()
    const token = await login(app, 'ML-HR-001')

    const users = await request(app).get('/api/admin/users').set('Authorization', `Bearer ${token}`)
    expect(users.status).toBe(200)

    const update = await request(app)
      .patch('/api/admin/users/user-employee/roles')
      .set('Authorization', `Bearer ${token}`)
      .send({ roles: ['EMPLOYEE', 'ADMIN'] })
    expect(update.status).toBe(403)
  })

  it('chỉ ADMIN được đổi vai trò; thay đổi được lưu và ghi audit', async () => {
    const { app, database } = setup()
    await database.run('UPDATE users SET roles=? WHERE id=?', [
      JSON.stringify(['EMPLOYEE', 'ADMIN']),
      'user-hr',
    ])
    const token = await login(app, 'ML-HR-001')

    const response = await request(app)
      .patch('/api/admin/users/user-employee/roles')
      .set('Authorization', `Bearer ${token}`)
      .send({ roles: ['EMPLOYEE', 'HR'] })
    expect(response.status).toBe(200)
    expect((response.body as { data: { id: string; roles: string[] } }).data).toEqual({
      id: 'user-employee',
      roles: ['EMPLOYEE', 'HR'],
    })

    const row = await database.get<{ roles: string }>('SELECT roles FROM users WHERE id=?', [
      'user-employee',
    ])
    expect(JSON.parse(row?.roles ?? '[]')).toEqual(['EMPLOYEE', 'HR'])

    const audit = await database.get<{ action: string; detail: string }>(
      "SELECT action,detail FROM audit_logs WHERE action='USER_ROLES_UPDATE' ORDER BY created_at DESC LIMIT 1",
    )
    expect(audit?.action).toBe('USER_ROLES_UPDATE')
    expect(JSON.parse(audit?.detail ?? '{}')).toMatchObject({
      before: ['EMPLOYEE'],
      after: ['EMPLOYEE', 'HR'],
    })
  })

  it('ADMIN không thể tự thu hồi quyền ADMIN của chính mình', async () => {
    const { app, database } = setup()
    await database.run('UPDATE users SET roles=? WHERE id=?', [
      JSON.stringify(['EMPLOYEE', 'ADMIN']),
      'user-hr',
    ])
    const token = await login(app, 'ML-HR-001')

    const response = await request(app)
      .patch('/api/admin/users/user-hr/roles')
      .set('Authorization', `Bearer ${token}`)
      .send({ roles: ['EMPLOYEE'] })
    expect(response.status).toBe(409)
    expect((response.body as { error: string }).error).toBe('CANNOT_REVOKE_OWN_ADMIN')
  })

  it('MHC_MANAGER không có quyền phân quyền tài khoản', async () => {
    const { app, database } = setup()
    await database.run('UPDATE users SET roles=? WHERE id=?', [
      JSON.stringify(['EMPLOYEE', 'MHC_MANAGER']),
      'user-hr',
    ])
    const token = await login(app, 'ML-HR-001')

    const response = await request(app)
      .patch('/api/admin/users/user-employee/roles')
      .set('Authorization', `Bearer ${token}`)
      .send({ roles: ['EMPLOYEE', 'HR'] })
    expect(response.status).toBe(403)
  })

  it('HR không gọi được các endpoint ADMIN-only hoặc MHC_MANAGER-only', async () => {
    const { app, database } = setup()
    await database.run('UPDATE users SET roles=? WHERE id=?', [
      JSON.stringify(['EMPLOYEE', 'HR']),
      'user-hr',
    ])
    const token = await login(app, 'ML-HR-001')
    const auth = { Authorization: `Bearer ${token}` }

    expect(
      (
        await request(app)
          .patch('/api/admin/clubs/bong-da/leader')
          .set(auth)
          .send({ userId: 'user-employee' })
      ).status,
    ).toBe(403)
    expect((await request(app).get('/api/admin/mhc/audit').set(auth)).status).toBe(403)
    expect(
      (await request(app).post('/api/admin/mhc/import').set(auth).send({ rows: [] })).status,
    ).toBe(403)
  })

  it('MHC_MANAGER không vào được các endpoint HR/ADMIN', async () => {
    const { app, database } = setup()
    await database.run('UPDATE users SET roles=? WHERE id=?', [
      JSON.stringify(['EMPLOYEE', 'MHC_MANAGER']),
      'user-hr',
    ])
    const token = await login(app, 'ML-HR-001')
    const auth = { Authorization: `Bearer ${token}` }

    expect((await request(app).get('/api/admin/users').set(auth)).status).toBe(403)
    expect((await request(app).get('/api/admin/reports').set(auth)).status).toBe(403)
    expect((await request(app).get('/api/admin/mhc/audit').set(auth)).status).toBe(200)
  })

  it('thu hồi HR có hiệu lực ngay với token cũ và thu hồi refresh session', async () => {
    const { app, database } = setup()
    await database.run('UPDATE users SET roles=? WHERE id=?', [
      JSON.stringify(['EMPLOYEE', 'HR', 'MHC_MANAGER', 'ADMIN']),
      'user-hr',
    ])
    const adminToken = await login(app, 'ML-HR-001')

    const promote = await request(app)
      .patch('/api/admin/users/user-employee/roles')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roles: ['EMPLOYEE', 'HR'] })
    expect(promote.status).toBe(200)

    const employeeAgent = request.agent(app)
    const employeeLogin = await employeeAgent
      .post('/api/auth/mock-login')
      .send({ employeeId: 'ML-2022-084' })
    expect(employeeLogin.status).toBe(200)
    const employeeToken = (employeeLogin.body as { token: string }).token
    expect(
      (await request(app).get('/api/admin/users').set('Authorization', `Bearer ${employeeToken}`))
        .status,
    ).toBe(200)

    const demote = await request(app)
      .patch('/api/admin/users/user-employee/roles')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roles: ['EMPLOYEE'] })
    expect(demote.status).toBe(200)

    expect(
      (await request(app).get('/api/admin/users').set('Authorization', `Bearer ${employeeToken}`))
        .status,
    ).toBe(403)
    const sessions = await database.all<{ revoked_at: string | null }>(
      'SELECT revoked_at FROM refresh_sessions WHERE user_id=?',
      ['user-employee'],
    )
    expect(sessions.length).toBeGreaterThan(0)
    expect(sessions.every((session) => Boolean(session.revoked_at))).toBe(true)
    expect((await employeeAgent.post('/api/auth/refresh')).status).toBe(401)
  })

  it('cấp quyền mới có hiệu lực ngay với token cũ', async () => {
    const { app, database } = setup()
    await database.run('UPDATE users SET roles=? WHERE id=?', [
      JSON.stringify(['EMPLOYEE', 'HR', 'ADMIN']),
      'user-hr',
    ])
    const adminToken = await login(app, 'ML-HR-001')
    const employeeToken = await login(app, 'ML-2022-084')
    expect(
      (await request(app).get('/api/admin/users').set('Authorization', `Bearer ${employeeToken}`))
        .status,
    ).toBe(403)

    const promote = await request(app)
      .patch('/api/admin/users/user-employee/roles')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ roles: ['EMPLOYEE', 'HR'] })
    expect(promote.status).toBe(200)
    expect(
      (await request(app).get('/api/admin/users').set('Authorization', `Bearer ${employeeToken}`))
        .status,
    ).toBe(200)
  })

  it('ADMIN không thể tự thêm hoặc bớt MHC_MANAGER của chính mình', async () => {
    const { app, database } = setup()
    await database.run('UPDATE users SET roles=? WHERE id=?', [
      JSON.stringify(['EMPLOYEE', 'HR', 'ADMIN']),
      'user-hr',
    ])
    const token = await login(app, 'ML-HR-001')

    const add = await request(app)
      .patch('/api/admin/users/user-hr/roles')
      .set('Authorization', `Bearer ${token}`)
      .send({ roles: ['EMPLOYEE', 'HR', 'ADMIN', 'MHC_MANAGER'] })
    expect(add.status).toBe(409)
    expect((add.body as { error: string }).error).toBe('CANNOT_CHANGE_OWN_SENSITIVE_ROLE')
    const afterAdd = await database.get<{ roles: string }>('SELECT roles FROM users WHERE id=?', [
      'user-hr',
    ])
    expect(JSON.parse(afterAdd?.roles ?? '[]')).toEqual(['EMPLOYEE', 'HR', 'ADMIN'])

    await database.run('UPDATE users SET roles=? WHERE id=?', [
      JSON.stringify(['EMPLOYEE', 'HR', 'ADMIN', 'MHC_MANAGER']),
      'user-hr',
    ])
    const remove = await request(app)
      .patch('/api/admin/users/user-hr/roles')
      .set('Authorization', `Bearer ${token}`)
      .send({ roles: ['EMPLOYEE', 'HR', 'ADMIN'] })
    expect(remove.status).toBe(409)
    expect((remove.body as { error: string }).error).toBe('CANNOT_CHANGE_OWN_SENSITIVE_ROLE')
    const afterRemove = await database.get<{ roles: string }>(
      'SELECT roles FROM users WHERE id=?',
      ['user-hr'],
    )
    expect(JSON.parse(afterRemove?.roles ?? '[]')).toEqual([
      'EMPLOYEE',
      'HR',
      'ADMIN',
      'MHC_MANAGER',
    ])
  })

  it('ADMIN thêm MHC_MANAGER cho người khác và audit ghi nhận role nhạy cảm', async () => {
    const { app, database } = setup()
    await database.run('UPDATE users SET roles=? WHERE id=?', [
      JSON.stringify(['EMPLOYEE', 'HR', 'ADMIN']),
      'user-hr',
    ])
    const token = await login(app, 'ML-HR-001')

    const response = await request(app)
      .patch('/api/admin/users/user-employee/roles')
      .set('Authorization', `Bearer ${token}`)
      .send({ roles: ['EMPLOYEE', 'MHC_MANAGER'] })
    expect(response.status).toBe(200)

    const audit = await database.get<{ detail: string }>(
      "SELECT detail FROM audit_logs WHERE action='USER_ROLES_UPDATE' ORDER BY created_at DESC LIMIT 1",
    )
    expect(JSON.parse(audit?.detail ?? '{}')).toMatchObject({
      before: ['EMPLOYEE'],
      after: ['EMPLOYEE', 'MHC_MANAGER'],
      sensitiveRoleChanged: true,
    })
  })
})
