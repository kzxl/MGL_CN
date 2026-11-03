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

/** Tạo buổi họp tương lai để test không phụ thuộc ngày chạy thực tế. */
async function createFutureMeeting(app: ReturnType<typeof createApp>, token: string) {
  const startsAt = new Date()
  startsAt.setDate(startsAt.getDate() + 7)
  startsAt.setHours(17, 30, 0, 0)
  const endsAt = new Date(startsAt)
  endsAt.setHours(18, 30, 0, 0)
  const title = `Họp Hội MHC E2E ${startsAt.toISOString()}`
  const response = await request(app)
    .post('/api/admin/mhc/meetings')
    .set('Authorization', `Bearer ${token}`)
    .send({
      title,
      startsAt: startsAt.toISOString(),
      endsAt: endsAt.toISOString(),
      location: 'Phòng họp E2E - Tòa nhà Mỹ Lan',
      notes: 'Buổi họp do test tạo tự động',
    })
  expect(response.status).toBe(201)
  return (response.body as { data: { id: string; title: string } }).data
}

describe('Hội MHC — lịch chung CLB, họp Hội và tập ngoài CLB', () => {
  it('hồ sơ MHC trả lịch họp, nhật ký tự tập và thống kê 7 ngày', async () => {
    const { app } = setup()
    const hrToken = await login(app, 'ML-HR-001')
    const meeting = await createFutureMeeting(app, hrToken)
    const token = await login(app, 'MLG00033')
    const response = await request(app).get('/api/mhc/me').set('Authorization', `Bearer ${token}`)

    expect(response.status).toBe(200)
    const body = response.body as {
      data: {
        isMember: boolean
        upcomingMeetings: Array<{ id: string; title: string }>
        recentTrainingLogs: Array<{ id: string; activity: string }>
        trainingSummary: { extraSessions: number; extraMinutes: number }
      }
    }
    expect(body.data.isMember).toBe(true)
    expect(
      body.data.upcomingMeetings.some(
        (item) => item.id === meeting.id && item.title === meeting.title,
      ),
    ).toBe(true)
    expect(
      body.data.recentTrainingLogs.some(
        (item) => item.id === 'training-log-1' && item.activity === 'Chạy bộ tại nhà',
      ),
    ).toBe(true)
    expect(typeof body.data.trainingSummary.extraSessions).toBe('number')
    expect(typeof body.data.trainingSummary.extraMinutes).toBe('number')
  })

  it('hội viên tạo, đọc và xóa buổi tập ngoài CLB', async () => {
    const { app } = setup()
    const token = await login(app, 'MLG00033')
    const created = await request(app)
      .post('/api/mhc/training-logs')
      .set('Authorization', `Bearer ${token}`)
      .send({
        trainingDate: '2026-10-25',
        durationMinutes: 45,
        activity: 'Chạy bộ tại nhà',
        location: 'Nhà riêng',
        notes: 'Chạy 5 km',
      })

    expect(created.status).toBe(201)
    const createdBody = created.body as {
      data: {
        id: string
        trainingDate: string
        durationMinutes: number
        activity: string
        employeeId: string
      }
    }
    expect(createdBody.data).toMatchObject({
      trainingDate: '2026-10-25',
      durationMinutes: 45,
      activity: 'Chạy bộ tại nhà',
      employeeId: 'MLG00033',
    })
    const id = createdBody.data.id

    const list = await request(app)
      .get('/api/mhc/training-logs?from=2026-10-25T00:00:00%2B07:00&to=2026-10-25T23:59:59%2B07:00')
      .set('Authorization', `Bearer ${token}`)
    expect(list.status).toBe(200)
    expect((list.body as { data: Array<{ id: string }> }).data.some((log) => log.id === id)).toBe(
      true,
    )

    expect(
      (
        await request(app)
          .delete(`/api/mhc/training-logs/${id}`)
          .set('Authorization', `Bearer ${token}`)
      ).status,
    ).toBe(204)
    expect(
      (
        await request(app)
          .delete(`/api/mhc/training-logs/${id}`)
          .set('Authorization', `Bearer ${token}`)
      ).status,
    ).toBe(404)
  })

  it('hội viên báo vắng họp Hội MHC', async () => {
    const { app } = setup()
    const hrToken = await login(app, 'ML-HR-001')
    const meeting = await createFutureMeeting(app, hrToken)
    const token = await login(app, 'MLG00033')
    const response = await request(app)
      .post(`/api/mhc/meetings/${meeting.id}/absence`)
      .set('Authorization', `Bearer ${token}`)
      .send({ reason: 'Trùng lịch công tác' })

    expect(response.status).toBe(200)
    const body = response.body as {
      data: { meetingId: string; status: string; reason: string }
    }
    expect(body.data).toMatchObject({
      meetingId: meeting.id,
      status: 'EXCUSED',
      reason: 'Trùng lịch công tác',
    })

    const me = await request(app).get('/api/mhc/me').set('Authorization', `Bearer ${token}`)
    const upcoming = (
      me.body as { data: { upcomingMeetings: Array<{ id: string; attendanceStatus: string }> } }
    ).data.upcomingMeetings.find((item) => item.id === meeting.id)
    expect(upcoming?.attendanceStatus).toBe('EXCUSED')
  })

  it('nhân viên không phải hội viên không được ghi nhận tập ngoài CLB', async () => {
    const { app } = setup()
    const token = await login(app, 'ML-HR-001')
    const response = await request(app)
      .post('/api/mhc/training-logs')
      .set('Authorization', `Bearer ${token}`)
      .send({ trainingDate: '2026-10-25', durationMinutes: 30, activity: 'Đi bộ' })
    expect(response.status).toBe(403)
  })

  it('quản trị tạo buổi họp, điểm danh, cập nhật và xóa', async () => {
    const { app } = setup()
    const token = await login(app, 'ML-HR-001')
    const created = await request(app)
      .post('/api/admin/mhc/meetings')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Họp Hội MHC tháng 12/2026',
        startsAt: '2026-12-18T17:30:00+07:00',
        endsAt: '2026-12-18T18:30:00+07:00',
        location: 'Phòng họp 2 - Tòa nhà Mỹ Lan',
        notes: 'Tổng kết năm',
      })

    expect(created.status).toBe(201)
    const createdBody = created.body as {
      data: { id: string; title: string; status: string }
    }
    const meetingId = createdBody.data.id
    expect(createdBody.data).toMatchObject({
      title: 'Họp Hội MHC tháng 12/2026',
      status: 'SCHEDULED',
    })

    const attendance = await request(app)
      .post(`/api/admin/mhc/meetings/${meetingId}/attendance`)
      .set('Authorization', `Bearer ${token}`)
      .send({ employeeId: 'MLG00033', status: 'PRESENT' })
    expect(attendance.status).toBe(200)
    const attendanceBody = attendance.body as {
      data: { employeeId: string; status: string }
    }
    expect(attendanceBody.data).toMatchObject({
      employeeId: 'MLG00033',
      status: 'PRESENT',
    })

    const detail = await request(app)
      .get(`/api/admin/mhc/meetings/${meetingId}/attendance`)
      .set('Authorization', `Bearer ${token}`)
    expect(detail.status).toBe(200)
    const detailBody = detail.body as {
      data: {
        meeting: { id: string }
        data: Array<{ employeeId: string; status: string | null }>
      }
    }
    expect(detailBody.data.meeting.id).toBe(meetingId)
    expect(detailBody.data.data.find((item) => item.employeeId === 'MLG00033')?.status).toBe(
      'PRESENT',
    )

    const updated = await request(app)
      .patch(`/api/admin/mhc/meetings/${meetingId}`)
      .set('Authorization', `Bearer ${token}`)
      .send({ status: 'COMPLETED' })
    expect(updated.status).toBe(200)
    expect((updated.body as { data: { status: string } }).data.status).toBe('COMPLETED')

    expect(
      (
        await request(app)
          .delete(`/api/admin/mhc/meetings/${meetingId}`)
          .set('Authorization', `Bearer ${token}`)
      ).status,
    ).toBe(204)
  })

  it('chỉ điểm danh hội viên đang hoạt động thuộc đúng CLB và luôn ghi source MANUAL', async () => {
    const { app, database } = setup()
    const token = await login(app, 'ML-HR-001')

    const outsider = await request(app)
      .post('/api/admin/mhc/sessions/session-cau-long-1029/attendance')
      .set('Authorization', `Bearer ${token}`)
      .send({ employeeId: 'MLG00532', status: 'PRESENT' })
    expect(outsider.status).toBe(400)
    expect((outsider.body as { error: string }).error).toBe('MEMBER_NOT_IN_CLUB')
    expect(
      await database.get('SELECT * FROM session_attendance WHERE session_id=? AND user_id=?', [
        'session-cau-long-1029',
        'user-mhc-3',
      ]),
    ).toBeUndefined()

    const spoofedSource = await request(app)
      .post('/api/admin/mhc/sessions/session-cau-long-1029/attendance')
      .set('Authorization', `Bearer ${token}`)
      .send({ employeeId: 'MLG00033', status: 'PRESENT', source: 'QR' })
    expect(spoofedSource.status).toBe(200)
    const stored = await database.get<{ source: string }>(
      'SELECT source FROM session_attendance WHERE session_id=? AND user_id=?',
      ['session-cau-long-1029', 'user-mhc-1'],
    )
    expect(stored?.source).toBe('MANUAL')

    const valid = await request(app)
      .post('/api/admin/mhc/sessions/session-cau-long-1029/attendance')
      .set('Authorization', `Bearer ${token}`)
      .send({ employeeId: 'MLG00060', status: 'PRESENT' })
    expect(valid.status).toBe(200)
  })

  it('che lý do sức khỏe trong audit với người không có MHC_MANAGER', async () => {
    const { app, database } = setup()
    const hrToken = await login(app, 'ML-HR-001')
    const meeting = await createFutureMeeting(app, hrToken)
    const memberToken = await login(app, 'MLG00033')
    const reason = 'Bệnh tim bẩm sinh'

    expect(
      (
        await request(app)
          .post('/api/mhc/sessions/session-cau-long-1029/absence')
          .set('Authorization', `Bearer ${memberToken}`)
          .send({ reason })
      ).status,
    ).toBe(200)
    expect(
      (
        await request(app)
          .post(`/api/mhc/meetings/${meeting.id}/absence`)
          .set('Authorization', `Bearer ${memberToken}`)
          .send({ reason })
      ).status,
    ).toBe(200)

    await database.run('UPDATE users SET roles=? WHERE id=?', [
      JSON.stringify(['EMPLOYEE', 'ADMIN']),
      'user-hr',
    ])
    const adminToken = await login(app, 'ML-HR-001')
    const masked = await request(app)
      .get('/api/admin/mhc/audit?limit=200')
      .set('Authorization', `Bearer ${adminToken}`)
    expect(masked.status).toBe(200)
    const maskedRows = (
      masked.body as {
        data: Array<{ action: string; detail: string | null }>
      }
    ).data.filter((row) => ['MHC_REPORT_ABSENCE', 'MHC_MEETING_ABSENCE'].includes(row.action))
    const sessionAudit = maskedRows.find((row) => row.action === 'MHC_REPORT_ABSENCE')
    const meetingAudit = maskedRows.find((row) => row.action === 'MHC_MEETING_ABSENCE')
    expect(sessionAudit?.detail).toBeTruthy()
    expect(meetingAudit?.detail).toBeTruthy()
    for (const row of [sessionAudit, meetingAudit]) {
      expect(row?.detail).not.toContain(reason)
      expect(JSON.parse(row?.detail ?? '{}')).toMatchObject({
        reason: 'Đã ẩn lý do',
        reasonMasked: true,
      })
    }
    const stored = await database.get<{ detail: string }>(
      "SELECT detail FROM audit_logs WHERE action='MHC_REPORT_ABSENCE' ORDER BY created_at DESC LIMIT 1",
    )
    expect(stored?.detail).toContain(reason)

    await database.run('UPDATE users SET roles=? WHERE id=?', [
      JSON.stringify(['EMPLOYEE', 'ADMIN', 'MHC_MANAGER']),
      'user-hr',
    ])
    const managerToken = await login(app, 'ML-HR-001')
    const visible = await request(app)
      .get('/api/admin/mhc/audit?limit=200')
      .set('Authorization', `Bearer ${managerToken}`)
    const visibleSession = (
      visible.body as { data: Array<{ action: string; detail: string | null }> }
    ).data.find((row) => row.action === 'MHC_REPORT_ABSENCE')
    expect(JSON.parse(visibleSession?.detail ?? '{}')).toMatchObject({ reason })
  })

  it('quản trị xem được nhật ký tập ngoài CLB', async () => {
    const { app } = setup()
    const token = await login(app, 'ML-HR-001')
    const response = await request(app)
      .get('/api/admin/mhc/training-logs')
      .set('Authorization', `Bearer ${token}`)
    expect(response.status).toBe(200)
    expect(
      (response.body as { data: Array<{ employeeId: string; activity: string }> }).data,
    ).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ employeeId: 'MLG00033', activity: 'Chạy bộ tại nhà' }),
      ]),
    )
  })
})
