// @vitest-environment node
import { existsSync, mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import request from 'supertest'
import { afterEach, describe, expect, it } from 'vitest'

import { createApp } from './app.js'
import { createDatabase } from './db.js'

const PNG_HEADER = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0])
let uploadDirectory: string | undefined

function setup() {
  uploadDirectory = mkdtempSync(path.join(tmpdir(), 'mylan-profile-'))
  process.env.UPLOAD_DIR = uploadDirectory
  const database = createDatabase()
  return { app: createApp(database), database }
}

async function login(app: ReturnType<typeof createApp>) {
  const response = await request(app)
    .post('/api/auth/mock-login')
    .send({ employeeId: 'ML-2022-084' })
  return (response.body as { token: string }).token
}

afterEach(() => {
  delete process.env.UPLOAD_DIR
  if (uploadDirectory) rmSync(uploadDirectory, { recursive: true, force: true })
  uploadDirectory = undefined
})

describe('Ảnh đại diện và ảnh bìa của nhân viên', () => {
  it('nhân viên tự upload avatar/cover và nhận lại trong phiên đăng nhập', async () => {
    const { app, database } = setup()
    const token = await login(app)
    const auth = { Authorization: `Bearer ${token}` }

    const avatar = await request(app)
      .post('/api/me/avatar')
      .set(auth)
      .attach('image', PNG_HEADER, { filename: 'avatar.png', contentType: 'image/png' })
    expect(avatar.status).toBe(201)
    const avatarUrl = (avatar.body as { data: { url: string } }).data.url
    expect(avatarUrl).toMatch(/^\/uploads\//)

    const cover = await request(app)
      .post('/api/me/cover')
      .set(auth)
      .attach('image', PNG_HEADER, { filename: 'cover.png', contentType: 'image/png' })
    expect(cover.status).toBe(201)
    const coverUrl = (cover.body as { data: { url: string } }).data.url

    const row = await database.get<Record<string, unknown>>(
      'SELECT avatar_url,avatar_source,cover_url FROM users WHERE id=?',
      ['user-employee'],
    )
    expect(row).toMatchObject({
      avatar_url: avatarUrl,
      avatar_source: 'CUSTOM',
      cover_url: coverUrl,
    })

    const relogin = await request(app)
      .post('/api/auth/mock-login')
      .send({ employeeId: 'ML-2022-084' })
    expect(relogin.body).toMatchObject({
      user: { avatarUrl, coverUrl },
    })

    const removed = await request(app).delete('/api/me/avatar').set(auth)
    expect(removed.status).toBe(204)
    const afterDelete = await database.get<Record<string, unknown>>(
      'SELECT avatar_url,avatar_source FROM users WHERE id=?',
      ['user-employee'],
    )
    expect(afterDelete).toMatchObject({ avatar_url: null, avatar_source: 'MLG' })
    const filename = avatarUrl.replace('/uploads/', '')
    expect(existsSync(path.join(uploadDirectory!, filename))).toBe(false)
  })

  it('từ chối file không phải ảnh và yêu cầu đăng nhập', async () => {
    const { app } = setup()
    const token = await login(app)
    const auth = { Authorization: `Bearer ${token}` }

    const anonymous = await request(app)
      .post('/api/me/avatar')
      .attach('image', PNG_HEADER, { filename: 'avatar.png', contentType: 'image/png' })
    expect(anonymous.status).toBe(401)

    const text = await request(app)
      .post('/api/me/cover')
      .set(auth)
      .attach('image', Buffer.from('text'), { filename: 'note.txt', contentType: 'text/plain' })
    expect(text.status).toBe(400)

    const spoofed = await request(app)
      .post('/api/me/cover')
      .set(auth)
      .attach('image', Buffer.from('not-an-image'), {
        filename: 'fake.png',
        contentType: 'image/png',
      })
    expect(spoofed.status).toBe(400)
  })
})
