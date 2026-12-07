// @vitest-environment node
import request from 'supertest'
import { describe, expect, it } from 'vitest'

import { createApp } from './app.js'
import { createDatabase } from './db.js'

type LoginBody = { token: string }
type TournamentBody = { data: { id: string } }
type DetailBody = {
  data: {
    canManage: boolean
    canRegister: boolean
    sports: Array<{
      id: string
      format: string
      participants: Array<{ id: string; name: string; members: Array<{ employeeId: string }> }>
      matches: Array<{ id: string; scoreA: number | null; scoreB: number | null }>
      standings: Array<{ name: string; points: number }>
    }>
  }
}

async function login(app: ReturnType<typeof createApp>, employeeId: string) {
  const response = await request(app).post('/api/auth/mock-login').send({ employeeId })
  return (response.body as LoginBody).token
}

const TOURNAMENT_INPUT = {
  name: 'Hội thao Mỹ Lan 2026',
  description: 'Giải thể thao nội bộ nhiều môn dành cho toàn bộ nhân viên.',
  scope: 'COMPANY',
  location: 'Nhà thi đấu Đa năng Mỹ Lan',
  registrationDeadline: '2027-10-30T23:59:00+07:00',
  startsAt: '2027-11-01T08:00:00+07:00',
  endsAt: '2027-11-03T18:00:00+07:00',
}

describe('Giải đấu nội bộ', () => {
  it('HR tạo giải nhiều môn, nhân viên đăng ký và sinh lịch 4 thể thức', async () => {
    const app = createApp(createDatabase())
    const hr = await login(app, 'ML-HR-001')
    const players = await Promise.all(
      ['ML-2022-084', 'MLG00033', 'MLG00060', 'MLG00532'].map((code) => login(app, code)),
    )

    const created = await request(app)
      .post('/api/tournaments')
      .set('Authorization', `Bearer ${hr}`)
      .send({
        ...TOURNAMENT_INPUT,
        kind: 'SPORTS_FESTIVAL',
        sports: [
          { name: 'Cầu lông', participantType: 'INDIVIDUAL', format: 'ROUND_ROBIN', teamSize: 1 },
          { name: 'Bóng bàn', participantType: 'INDIVIDUAL', format: 'KNOCKOUT', teamSize: 1 },
          { name: 'Kéo co', participantType: 'INDIVIDUAL', format: 'GROUP_KNOCKOUT', teamSize: 1 },
          { name: 'Cờ vua', participantType: 'INDIVIDUAL', format: 'SWISS', teamSize: 1 },
        ],
      })
    expect(created.status).toBe(201)
    const tournamentId = (created.body as TournamentBody).data.id

    const detail = await request(app)
      .get(`/api/tournaments/${tournamentId}`)
      .set('Authorization', `Bearer ${hr}`)
    expect(detail.status).toBe(200)
    expect((detail.body as { data: { kind: string } }).data.kind).toBe('SPORTS_FESTIVAL')
    const sports = (detail.body as DetailBody).data.sports
    expect(sports).toHaveLength(4)

    for (const sport of sports) {
      for (const token of players) {
        const registration = await request(app)
          .post(`/api/tournaments/${tournamentId}/sports/${sport.id}/register`)
          .set('Authorization', `Bearer ${token}`)
          .send({})
        expect(registration.status).toBe(201)
      }
    }

    const generated = await Promise.all(
      sports.map((sport) =>
        request(app)
          .post(`/api/tournaments/${tournamentId}/sports/${sport.id}/generate`)
          .set('Authorization', `Bearer ${hr}`),
      ),
    )
    for (const response of generated) expect(response.status).toBe(200)

    const after = await request(app)
      .get(`/api/tournaments/${tournamentId}`)
      .set('Authorization', `Bearer ${hr}`)
    const afterSports = (after.body as DetailBody).data.sports
    const roundRobin = afterSports.find((sport) => sport.format === 'ROUND_ROBIN')
    const knockout = afterSports.find((sport) => sport.format === 'KNOCKOUT')
    const group = afterSports.find((sport) => sport.format === 'GROUP_KNOCKOUT')
    const swiss = afterSports.find((sport) => sport.format === 'SWISS')
    expect(roundRobin?.matches).toHaveLength(6)
    expect(knockout?.matches).toHaveLength(2)
    expect(group?.matches).toHaveLength(2)
    expect(swiss?.matches).toHaveLength(2)

    const rrMatch = roundRobin?.matches[0]
    expect(rrMatch).toBeDefined()
    const scored = await request(app)
      .patch(`/api/tournaments/matches/${rrMatch?.id}`)
      .set('Authorization', `Bearer ${hr}`)
      .send({ scoreA: 3, scoreB: 1 })
    expect(scored.status).toBe(200)

    const withStandings = await request(app)
      .get(`/api/tournaments/${tournamentId}`)
      .set('Authorization', `Bearer ${hr}`)
    const rrStandings = (withStandings.body as DetailBody).data.sports.find(
      (sport) => sport.format === 'ROUND_ROBIN',
    )?.standings
    expect(rrStandings?.[0]?.points).toBe(3)
  })

  it('Trò chơi nhân gian chỉ nhận loại trực tiếp hoặc vòng tròn', async () => {
    const app = createApp(createDatabase())
    const hr = await login(app, 'ML-HR-001')
    const created = await request(app)
      .post('/api/tournaments')
      .set('Authorization', `Bearer ${hr}`)
      .send({
        ...TOURNAMENT_INPUT,
        name: 'Trò chơi nhân gian Mỹ Lan 2026',
        kind: 'FOLK_GAMES',
        sports: [
          { name: 'Kéo co', participantType: 'INDIVIDUAL', format: 'KNOCKOUT', teamSize: 1 },
          {
            name: 'Nhảy bao bố',
            participantType: 'INDIVIDUAL',
            format: 'ROUND_ROBIN',
            teamSize: 1,
          },
        ],
      })
    expect(created.status).toBe(201)
    const tournamentId = (created.body as TournamentBody).data.id

    const detail = await request(app)
      .get(`/api/tournaments/${tournamentId}`)
      .set('Authorization', `Bearer ${hr}`)
    expect(detail.status).toBe(200)
    expect((detail.body as { data: { kind: string } }).data.kind).toBe('FOLK_GAMES')
    expect((detail.body as DetailBody).data.sports.map((sport) => sport.format)).toEqual([
      'KNOCKOUT',
      'ROUND_ROBIN',
    ])

    const rejected = await request(app)
      .post('/api/tournaments')
      .set('Authorization', `Bearer ${hr}`)
      .send({
        ...TOURNAMENT_INPUT,
        name: 'Trò chơi nhân gian không hợp lệ',
        kind: 'FOLK_GAMES',
        sports: [{ name: 'Cờ vua', participantType: 'INDIVIDUAL', format: 'SWISS', teamSize: 1 }],
      })
    expect(rejected.status).toBe(400)
    expect((rejected.body as { error: string }).error).toBe('VALIDATION_ERROR')
  })

  it('tạo lịch một môn không đóng đăng ký các môn còn lại', async () => {
    const app = createApp(createDatabase())
    const hr = await login(app, 'ML-HR-001')
    const player = await login(app, 'ML-2022-084')
    const secondPlayer = await login(app, 'MLG00033')
    const created = await request(app)
      .post('/api/tournaments')
      .set('Authorization', `Bearer ${hr}`)
      .send({
        ...TOURNAMENT_INPUT,
        sports: [
          { name: 'Cầu lông', participantType: 'INDIVIDUAL', format: 'ROUND_ROBIN', teamSize: 1 },
          { name: 'Cờ vua', participantType: 'INDIVIDUAL', format: 'KNOCKOUT', teamSize: 1 },
        ],
      })
    const tournamentId = (created.body as TournamentBody).data.id
    const detail = await request(app)
      .get(`/api/tournaments/${tournamentId}`)
      .set('Authorization', `Bearer ${hr}`)
    const [badminton, chess] = (detail.body as DetailBody).data.sports
    expect(badminton && chess).toBeTruthy()

    for (const token of [player, secondPlayer]) {
      const registration = await request(app)
        .post(`/api/tournaments/${tournamentId}/sports/${badminton?.id}/register`)
        .set('Authorization', `Bearer ${token}`)
        .send({})
      expect(registration.status).toBe(201)
    }
    const generated = await request(app)
      .post(`/api/tournaments/${tournamentId}/sports/${badminton?.id}/generate`)
      .set('Authorization', `Bearer ${hr}`)
    expect(generated.status).toBe(200)

    const chessRegistration = await request(app)
      .post(`/api/tournaments/${tournamentId}/sports/${chess?.id}/register`)
      .set('Authorization', `Bearer ${player}`)
      .send({})
    expect(chessRegistration.status).toBe(201)
  })

  it('chỉ HR/ADMIN tạo giải công ty; nhân viên thường bị chặn', async () => {
    const app = createApp(createDatabase())
    const employee = await login(app, 'ML-2022-084')
    const response = await request(app)
      .post('/api/tournaments')
      .set('Authorization', `Bearer ${employee}`)
      .send({
        ...TOURNAMENT_INPUT,
        sports: [
          { name: 'Cầu lông', participantType: 'INDIVIDUAL', format: 'ROUND_ROBIN', teamSize: 1 },
        ],
      })
    expect(response.status).toBe(403)
  })

  it('trưởng CLB tạo giải CLB và đăng ký đội có thành viên', async () => {
    const app = createApp(createDatabase())
    const leader = await login(app, 'MLG00033')
    const created = await request(app)
      .post('/api/tournaments')
      .set('Authorization', `Bearer ${leader}`)
      .send({
        ...TOURNAMENT_INPUT,
        name: 'Giải cầu lông nội bộ CLB',
        scope: 'CLUB',
        clubId: 'cau-long-chien-binh',
        sports: [{ name: 'Đôi nam nữ', participantType: 'TEAM', format: 'KNOCKOUT', teamSize: 2 }],
      })
    expect(created.status).toBe(201)
    const tournamentId = (created.body as TournamentBody).data.id

    const detail = await request(app)
      .get(`/api/tournaments/${tournamentId}`)
      .set('Authorization', `Bearer ${leader}`)
    const sportId = (detail.body as DetailBody).data.sports[0]?.id
    expect(sportId).toBeTruthy()

    const team = await request(app)
      .post(`/api/tournaments/${tournamentId}/sports/${sportId}/register`)
      .set('Authorization', `Bearer ${leader}`)
      .send({ teamName: 'Đôi Sấm Sét', memberEmployeeIds: ['MLG00060'] })
    expect(team.status).toBe(201)

    const after = await request(app)
      .get(`/api/tournaments/${tournamentId}`)
      .set('Authorization', `Bearer ${leader}`)
    const participant = (after.body as DetailBody).data.sports[0]?.participants[0]
    expect(participant?.name).toBe('Đôi Sấm Sét')
    expect(participant?.members.map((member) => member.employeeId)).toEqual(
      expect.arrayContaining(['MLG00033', 'MLG00060']),
    )
  })

  it('chặn thêm thành viên đội khi giải đã đóng hoặc đã sinh lịch', async () => {
    const database = createDatabase()
    const app = createApp(database)
    const leader = await login(app, 'MLG00033')
    const created = await request(app)
      .post('/api/tournaments')
      .set('Authorization', `Bearer ${leader}`)
      .send({
        ...TOURNAMENT_INPUT,
        name: 'Giải đồng đội CLB',
        scope: 'CLUB',
        clubId: 'cau-long-chien-binh',
        sports: [{ name: 'Đôi nam nữ', participantType: 'TEAM', format: 'KNOCKOUT', teamSize: 3 }],
      })
    expect(created.status).toBe(201)
    const tournamentId = (created.body as TournamentBody).data.id
    const detail = await request(app)
      .get(`/api/tournaments/${tournamentId}`)
      .set('Authorization', `Bearer ${leader}`)
    const sportId = (detail.body as DetailBody).data.sports[0]?.id
    const team = await request(app)
      .post(`/api/tournaments/${tournamentId}/sports/${sportId}/register`)
      .set('Authorization', `Bearer ${leader}`)
      .send({ teamName: 'Đội Ba Người', memberEmployeeIds: ['MLG00060'] })
    expect(team.status).toBe(201)
    const afterRegister = await request(app)
      .get(`/api/tournaments/${tournamentId}`)
      .set('Authorization', `Bearer ${leader}`)
    const participantId = (afterRegister.body as DetailBody).data.sports[0]?.participants[0]?.id

    const addMember = (employeeCode: string) =>
      request(app)
        .post(`/api/tournaments/participants/${participantId}/members`)
        .set('Authorization', `Bearer ${leader}`)
        .send({ employeeCode })

    const happy = await addMember('MLG00179')
    expect(happy.status).toBe(201)

    await database.run("UPDATE tournaments SET status='COMPLETED' WHERE id=?", [tournamentId])
    const closed = await addMember('ML-2022-084')
    expect(closed.status).toBe(409)
    expect((closed.body as { error: string }).error).toBe('REGISTRATION_CLOSED')

    await database.run(
      "UPDATE tournaments SET status='REGISTRATION',registration_deadline='2020-01-01T00:00:00+07:00' WHERE id=?",
      [tournamentId],
    )
    const expired = await addMember('ML-2022-084')
    expect(expired.status).toBe(409)
    expect((expired.body as { error: string }).error).toBe('REGISTRATION_CLOSED')

    await database.run(
      "UPDATE tournaments SET registration_deadline='2027-10-30T23:59:00+07:00' WHERE id=?",
      [tournamentId],
    )
    const now = new Date().toISOString()
    await database.run(
      `INSERT INTO tournament_matches
         (id,sport_id,round,group_name,match_no,participant_a_id,participant_b_id,
          starts_at,location,score_a,score_b,status,winner_id,created_at,updated_at)
       VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
      [
        `match-test-${tournamentId}`,
        sportId,
        1,
        null,
        1,
        participantId,
        null,
        null,
        null,
        null,
        null,
        'SCHEDULED',
        null,
        now,
        now,
      ],
    )
    const scheduled = await addMember('ML-2022-084')
    expect(scheduled.status).toBe(409)
    expect((scheduled.body as { error: string }).error).toBe('REGISTRATION_CLOSED')
  })

  it('BTC sửa ảnh bìa, trạng thái và xóa giải đấu', async () => {
    const app = createApp(createDatabase())
    const hr = await login(app, 'ML-HR-001')
    const auth = { Authorization: `Bearer ${hr}` }
    const created = await request(app)
      .post('/api/tournaments')
      .set(auth)
      .send({
        ...TOURNAMENT_INPUT,
        name: 'Giải kiểm thử CRUD ảnh bìa',
        kind: 'SPORTS_FESTIVAL',
        imageUrl: '/uploads/tournament-cover-test.webp',
        sports: [
          { name: 'Cầu lông', participantType: 'INDIVIDUAL', format: 'KNOCKOUT', teamSize: 1 },
        ],
      })
    expect(created.status).toBe(201)
    const tournamentId = (created.body as TournamentBody).data.id
    expect((created.body as { data: { imageUrl: string } }).data.imageUrl).toBe(
      '/uploads/tournament-cover-test.webp',
    )

    const updated = await request(app).patch(`/api/tournaments/${tournamentId}`).set(auth).send({
      name: 'Giải kiểm thử đã cập nhật',
      status: 'ONGOING',
      imageUrl: '/uploads/tournament-cover-updated.webp',
    })
    expect(updated.status).toBe(200)
    expect(
      (updated.body as { data: { name: string; status: string; imageUrl: string } }).data,
    ).toMatchObject({
      name: 'Giải kiểm thử đã cập nhật',
      status: 'ONGOING',
      imageUrl: '/uploads/tournament-cover-updated.webp',
    })

    expect((await request(app).delete(`/api/tournaments/${tournamentId}`).set(auth)).status).toBe(
      204,
    )
    expect((await request(app).get(`/api/tournaments/${tournamentId}`).set(auth)).status).toBe(404)
  })
})
