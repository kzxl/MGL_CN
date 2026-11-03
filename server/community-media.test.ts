// @vitest-environment node
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import request from 'supertest'
import { afterEach, describe, expect, it } from 'vitest'

import { createApp } from './app.js'
import { createDatabase } from './db.js'

const PNG_HEADER = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10, 0, 0, 0, 0])
const MP4_HEADER = Buffer.from([
  0, 0, 0, 24, 0x66, 0x74, 0x79, 0x70, 0x69, 0x73, 0x6f, 0x6d, 0, 0, 0, 0,
])
let uploadDirectory: string | undefined

function setup() {
  uploadDirectory = mkdtempSync(path.join(tmpdir(), 'mylan-community-'))
  process.env.UPLOAD_DIR = uploadDirectory
  const app = createApp(createDatabase())
  return app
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

describe('Media bài viết cộng đồng', () => {
  it('upload ảnh/video và gắn media vào bài viết', async () => {
    const app = setup()
    const token = await login(app)
    const auth = { Authorization: `Bearer ${token}` }

    const image = await request(app)
      .post('/api/community/uploads')
      .set(auth)
      .attach('media', PNG_HEADER, { filename: 'moment.png', contentType: 'image/png' })
    expect(image.status).toBe(201)
    const imageData = (image.body as { data: { url: string; mediaType: string } }).data
    expect(imageData.url).toMatch(/^\/uploads\//)
    expect(imageData.mediaType).toBe('IMAGE')

    const video = await request(app)
      .post('/api/community/uploads')
      .set(auth)
      .attach('media', MP4_HEADER, { filename: 'clip.mp4', contentType: 'video/mp4' })
    expect(video.status).toBe(201)
    const videoData = (video.body as { data: { url: string; mediaType: string } }).data
    expect(videoData.mediaType).toBe('VIDEO')

    const created = await request(app)
      .post('/api/community/posts')
      .set(auth)
      .send({ content: 'Khoảnh khắc đáng nhớ của đội.', mediaUrl: imageData.url })
    expect(created.status).toBe(201)
    const postId = (created.body as { data: { id: string } }).data.id

    const feed = await request(app).get('/api/community/posts').set(auth)
    const post = (feed.body as { data: Array<Record<string, unknown>> }).data.find(
      (item) => item.id === postId,
    )
    expect(post).toMatchObject({
      image_url: imageData.url,
      content: 'Khoảnh khắc đáng nhớ của đội.',
    })
  })

  it('từ chối file giả mạo và media URL ngoài /uploads', async () => {
    const app = setup()
    const token = await login(app)
    const auth = { Authorization: `Bearer ${token}` }

    const spoofed = await request(app)
      .post('/api/community/uploads')
      .set(auth)
      .attach('media', Buffer.from('not-a-video'), {
        filename: 'fake.mp4',
        contentType: 'video/mp4',
      })
    expect(spoofed.status).toBe(400)

    const external = await request(app)
      .post('/api/community/posts')
      .set(auth)
      .send({ content: 'Bài viết thử', mediaUrl: 'https://example.com/a.jpg' })
    expect(external.status).toBe(400)
  })
})
