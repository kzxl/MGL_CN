// @vitest-environment node
import request from 'supertest'
import { describe, expect, it } from 'vitest'

import { createApp } from './app.js'
import { createDatabase } from './db.js'

type LoginBody = { token: string }
type PostBody = {
  data: Array<{
    id: string
    author_name: string
    author_user_id: string | null
    author_avatar_url: string | null
  }>
}

async function login(app: ReturnType<typeof createApp>, employeeId: string) {
  const response = await request(app).post('/api/auth/mock-login').send({ employeeId })
  return (response.body as LoginBody).token
}

describe('Bài viết cộng đồng — avatar và quyền xóa', () => {
  it('trả avatar người đăng và cho tác giả xóa bài của mình', async () => {
    const database = createDatabase()
    const app = createApp(database)
    const author = await login(app, 'ML-2022-084')
    const auth = { Authorization: `Bearer ${author}` }
    const avatar = 'data:image/png;base64,Y29tbXVuaXR5LWF2YXRhcg=='
    await database.run("UPDATE users SET avatar_url=? WHERE id='user-employee'", [avatar])

    const created = await request(app)
      .post('/api/community/posts')
      .set(auth)
      .send({ content: 'Bài viết kiểm thử quyền xóa của tác giả.' })
    expect(created.status).toBe(201)
    const postId = (created.body as { data: { id: string } }).data.id

    const feed = await request(app).get('/api/community/posts').set(auth)
    const post = (feed.body as PostBody).data.find((item) => item.id === postId)
    expect(post).toMatchObject({
      author_name: 'Nguyễn Minh Anh',
      author_user_id: 'user-employee',
      author_avatar_url: avatar,
    })

    await request(app).post(`/api/community/posts/${postId}/like`).set(auth)
    await request(app)
      .post(`/api/community/posts/${postId}/comments`)
      .set(auth)
      .send({ content: 'Bình luận kiểm thử.' })

    const updated = await request(app)
      .patch(`/api/community/posts/${postId}`)
      .set(auth)
      .send({ content: 'Bài viết đã được tác giả chỉnh sửa.' })
    expect(updated.status).toBe(200)
    expect(
      await database.get<{ content: string }>('SELECT content FROM community_posts WHERE id=?', [
        postId,
      ]),
    ).toEqual({ content: 'Bài viết đã được tác giả chỉnh sửa.' })

    const deleted = await request(app).delete(`/api/community/posts/${postId}`).set(auth)
    expect(deleted.status).toBe(204)
    expect(
      await database.get('SELECT id FROM community_posts WHERE id=?', [postId]),
    ).toBeUndefined()
    expect(
      await database.get<{ count: number }>(
        'SELECT COUNT(*) AS count FROM community_comments WHERE post_id=?',
        [postId],
      ),
    ).toEqual({ count: 0 })
    expect(
      await database.get<{ count: number }>(
        'SELECT COUNT(*) AS count FROM community_likes WHERE post_id=?',
        [postId],
      ),
    ).toEqual({ count: 0 })
  })

  it('nhân viên khác bị chặn, HR được xóa bài', async () => {
    const database = createDatabase()
    const app = createApp(database)
    const author = await login(app, 'ML-2022-084')
    const other = await login(app, 'MLG00060')
    const hr = await login(app, 'ML-HR-001')

    const created = await request(app)
      .post('/api/community/posts')
      .set({ Authorization: `Bearer ${author}` })
      .send({ content: 'Bài viết kiểm thử quyền xóa của HR.' })
    const postId = (created.body as { data: { id: string } }).data.id

    const forbidden = await request(app)
      .delete(`/api/community/posts/${postId}`)
      .set({ Authorization: `Bearer ${other}` })
    expect(forbidden.status).toBe(403)

    const forbiddenEdit = await request(app)
      .patch(`/api/community/posts/${postId}`)
      .set({ Authorization: `Bearer ${other}` })
      .send({ content: 'Nhân viên khác không được sửa bài.' })
    expect(forbiddenEdit.status).toBe(403)

    const hrEdit = await request(app)
      .patch(`/api/community/posts/${postId}`)
      .set({ Authorization: `Bearer ${hr}` })
      .send({ content: 'HR cũng không sửa nội dung của người khác.' })
    expect(hrEdit.status).toBe(403)

    const deleted = await request(app)
      .delete(`/api/community/posts/${postId}`)
      .set({ Authorization: `Bearer ${hr}` })
    expect(deleted.status).toBe(204)
    expect(
      await database.get('SELECT id FROM community_posts WHERE id=?', [postId]),
    ).toBeUndefined()
  })
})
