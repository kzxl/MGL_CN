import { randomUUID } from 'node:crypto'
import type { Express, NextFunction, Request, Response } from 'express'
import { z } from 'zod'

import { getAuth, requireAuth, type TokenUser } from './auth.js'
import type { AppDatabase } from './data-store.js'

const PARTICIPANT_TYPES = ['INDIVIDUAL', 'TEAM'] as const
const FORMATS = ['ROUND_ROBIN', 'KNOCKOUT', 'GROUP_KNOCKOUT', 'SWISS'] as const
const FOLK_GAME_FORMATS: readonly TournamentFormat[] = ['KNOCKOUT', 'ROUND_ROBIN']

type ParticipantType = (typeof PARTICIPANT_TYPES)[number]
type TournamentFormat = (typeof FORMATS)[number]
type TournamentStatus = 'REGISTRATION' | 'ONGOING' | 'COMPLETED' | 'CANCELLED'
type TournamentKind = 'SPORTS_FESTIVAL' | 'FOLK_GAMES'

type TournamentRow = {
  id: string
  name: string
  description: string
  scope: 'COMPANY' | 'CLUB'
  kind: TournamentKind
  club_id: string | null
  location: string
  registration_deadline: string
  starts_at: string
  ends_at: string
  status: TournamentStatus
  image_url?: string | null
  created_by: string
  created_at: string
  club_name?: string | null
  sport_count?: number
}

type SportRow = {
  id: string
  tournament_id: string
  name: string
  participant_type: ParticipantType
  format: TournamentFormat
  team_size: number
  max_participants: number | null
  created_at: string
}

type ParticipantRow = {
  id: string
  sport_id: string
  kind: ParticipantType
  user_id: string | null
  team_name: string | null
  captain_user_id: string | null
  status: 'PENDING' | 'APPROVED' | 'WITHDRAWN'
  created_at: string
  individual_name?: string | null
  individual_code?: string | null
}

type TeamMemberRow = {
  id: string
  participant_id: string
  user_id: string
  role: string
  full_name: string
  employee_id: string
}

type MatchRow = {
  id: string
  sport_id: string
  round: number
  group_name: string | null
  match_no: number
  participant_a_id: string | null
  participant_b_id: string | null
  starts_at: string | null
  location: string | null
  score_a: number | null
  score_b: number | null
  status: 'SCHEDULED' | 'COMPLETED'
  winner_id: string | null
  created_at: string
  updated_at: string
}

type StandingRow = {
  participantId: string
  name: string
  played: number
  won: number
  drawn: number
  lost: number
  scoreFor: number
  scoreAgainst: number
  difference: number
  points: number
}

class TournamentError extends Error {
  constructor(
    readonly status: number,
    message: string,
    readonly code = 'TOURNAMENT_ERROR',
  ) {
    super(message)
    this.name = 'TournamentError'
  }
}

function route(handler: (request: Request, response: Response) => Promise<unknown>) {
  return async (request: Request, response: Response, next: NextFunction) => {
    try {
      await handler(request, response)
    } catch (error) {
      if (error instanceof TournamentError) {
        response.status(error.status).json({ error: error.code, message: error.message })
        return
      }
      next(error)
    }
  }
}

function nowIso() {
  return new Date().toISOString()
}

function toTimestamp(value: string | null | undefined): number | undefined {
  if (!value) return undefined
  const timestamp = new Date(value).getTime()
  return Number.isNaN(timestamp) ? undefined : timestamp
}

function participantName(participant: ParticipantRow | undefined): string {
  if (!participant) return 'Chờ xác định'
  return participant.kind === 'TEAM'
    ? participant.team_name || 'Đội chưa đặt tên'
    : participant.individual_name || participant.individual_code || 'Cá nhân'
}

function mapTournament(row: TournamentRow) {
  return {
    id: row.id,
    name: row.name,
    description: row.description,
    scope: row.scope,
    kind: row.kind,
    clubId: row.club_id,
    clubName: row.club_name ?? null,
    location: row.location,
    registrationDeadline: row.registration_deadline,
    startsAt: row.starts_at,
    endsAt: row.ends_at,
    status: row.status,
    imageUrl: row.image_url ?? null,
    createdAt: row.created_at,
  }
}

function mapSport(row: SportRow) {
  return {
    id: row.id,
    name: row.name,
    participantType: row.participant_type,
    format: row.format,
    teamSize: Number(row.team_size),
    maxParticipants: row.max_participants === null ? null : Number(row.max_participants),
  }
}

function mapMatch(row: MatchRow, names: Map<string, string>) {
  return {
    id: row.id,
    round: Number(row.round),
    groupName: row.group_name,
    matchNo: Number(row.match_no),
    participantAId: row.participant_a_id,
    participantBId: row.participant_b_id,
    participantAName: row.participant_a_id
      ? (names.get(row.participant_a_id) ?? 'Chờ xác định')
      : 'Chờ xác định',
    participantBName: row.participant_b_id
      ? (names.get(row.participant_b_id) ?? 'Chờ xác định')
      : 'Chờ xác định',
    startsAt: row.starts_at,
    location: row.location,
    scoreA: row.score_a === null ? null : Number(row.score_a),
    scoreB: row.score_b === null ? null : Number(row.score_b),
    status: row.status,
    winnerId: row.winner_id,
  }
}

async function loadTournament(database: AppDatabase, tournamentId: string) {
  return database.get<TournamentRow>(
    `SELECT t.*, c.name AS club_name FROM tournaments t
       LEFT JOIN clubs c ON c.id=t.club_id WHERE t.id=?`,
    [tournamentId],
  )
}

async function permissions(database: AppDatabase, auth: TokenUser, tournament: TournamentRow) {
  let canManage = auth.roles.includes('ADMIN')
  if (tournament.scope === 'COMPANY' && auth.roles.includes('HR')) canManage = true
  if (tournament.scope === 'CLUB' && tournament.club_id && auth.roles.includes('CLUB_LEADER')) {
    const club = await database.get<{ leader_user_id: string | null }>(
      'SELECT leader_user_id FROM clubs WHERE id=?',
      [tournament.club_id],
    )
    if (club?.leader_user_id === auth.id) canManage = true
  }

  let canRegister = false
  const deadline = toTimestamp(tournament.registration_deadline)
  const open =
    (tournament.status === 'REGISTRATION' || tournament.status === 'ONGOING') &&
    (deadline === undefined || deadline > Date.now())
  if (open) {
    if (canManage || tournament.scope === 'COMPANY') canRegister = true
    else if (tournament.scope === 'CLUB' && tournament.club_id) {
      const membership = await database.get(
        `SELECT 1 AS found FROM club_memberships WHERE club_id=? AND user_id=?
         UNION
         SELECT 1 AS found FROM mhc_club_assignments a
           JOIN mhc_members m ON m.id=a.member_id AND m.status='ACTIVE'
          WHERE a.club_id=? AND a.ended_at IS NULL AND m.user_id=?
         LIMIT 1`,
        [tournament.club_id, auth.id, tournament.club_id, auth.id],
      )
      canRegister = Boolean(membership)
    }
  }
  return { canManage, canRegister }
}

async function loadSport(database: AppDatabase, tournamentId: string, sportId: string) {
  return database.get<SportRow>('SELECT * FROM tournament_sports WHERE id=? AND tournament_id=?', [
    sportId,
    tournamentId,
  ])
}

async function loadParticipants(database: AppDatabase, sportId: string) {
  return database.all<ParticipantRow>(
    `SELECT p.*, u.full_name AS individual_name, u.employee_id AS individual_code
       FROM tournament_participants p
       LEFT JOIN users u ON u.id=p.user_id
      WHERE p.sport_id=? ORDER BY p.created_at ASC`,
    [sportId],
  )
}

async function loadTeamMembers(database: AppDatabase, participantIds: string[]) {
  if (participantIds.length === 0) return []
  const placeholders = participantIds.map(() => '?').join(',')
  return database.all<TeamMemberRow>(
    `SELECT m.*, u.full_name, u.employee_id
       FROM tournament_team_members m JOIN users u ON u.id=m.user_id
      WHERE m.participant_id IN (${placeholders}) ORDER BY m.added_at ASC`,
    participantIds,
  )
}

function buildStandings(participants: ParticipantRow[], matches: MatchRow[]): StandingRow[] {
  const rows = new Map<string, StandingRow>()
  for (const participant of participants) {
    if (participant.status !== 'APPROVED') continue
    rows.set(participant.id, {
      participantId: participant.id,
      name: participantName(participant),
      played: 0,
      won: 0,
      drawn: 0,
      lost: 0,
      scoreFor: 0,
      scoreAgainst: 0,
      difference: 0,
      points: 0,
    })
  }

  for (const match of matches) {
    if (match.status !== 'COMPLETED') continue
    const a = match.participant_a_id ? rows.get(match.participant_a_id) : undefined
    const b = match.participant_b_id ? rows.get(match.participant_b_id) : undefined
    if (!a && !b) continue
    const scoreA = match.score_a === null ? 0 : Number(match.score_a)
    const scoreB = match.score_b === null ? 0 : Number(match.score_b)
    if (a && !b) {
      a.played += 1
      a.won += 1
      a.points += 3
      continue
    }
    if (b && !a) {
      b.played += 1
      b.won += 1
      b.points += 3
      continue
    }
    if (!a || !b) continue
    a.played += 1
    b.played += 1
    a.scoreFor += scoreA
    a.scoreAgainst += scoreB
    b.scoreFor += scoreB
    b.scoreAgainst += scoreA
    if (scoreA > scoreB) {
      a.won += 1
      b.lost += 1
      a.points += 3
    } else if (scoreA < scoreB) {
      b.won += 1
      a.lost += 1
      b.points += 3
    } else {
      a.drawn += 1
      b.drawn += 1
      a.points += 1
      b.points += 1
    }
  }

  return [...rows.values()]
    .map((row) => ({ ...row, difference: row.scoreFor - row.scoreAgainst }))
    .sort(
      (left, right) =>
        right.points - left.points ||
        right.difference - left.difference ||
        right.scoreFor - left.scoreFor ||
        left.name.localeCompare(right.name, 'vi'),
    )
}

function roundRobinRounds(
  participants: ParticipantRow[],
): Array<Array<[ParticipantRow, ParticipantRow]>> {
  const list: Array<ParticipantRow | null> = [...participants]
  if (list.length % 2 === 1) list.push(null)
  const rounds: Array<Array<[ParticipantRow, ParticipantRow]>> = []
  for (let roundIndex = 0; roundIndex < list.length - 1; roundIndex += 1) {
    const pairs: Array<[ParticipantRow, ParticipantRow]> = []
    for (let index = 0; index < list.length / 2; index += 1) {
      const first = list[index]
      const second = list[list.length - 1 - index]
      if (first && second) pairs.push([first, second])
    }
    rounds.push(pairs)
    const last = list.pop()
    if (last) list.splice(1, 0, last)
  }
  return rounds
}

function slotTime(baseIso: string, slot: number) {
  const base = toTimestamp(baseIso)
  if (base === undefined) return null
  return new Date(base + slot * 60 * 60 * 1000).toISOString()
}

async function createMatch(
  database: AppDatabase,
  input: {
    sportId: string
    round: number
    groupName: string | null
    matchNo: number
    participantAId: string | null
    participantBId: string | null
    startsAt: string | null
    location: string
    completed?: boolean
    winnerId?: string | null
  },
) {
  const id = `match-${randomUUID()}`
  const now = nowIso()
  await database.run(
    `INSERT INTO tournament_matches
     (id,sport_id,round,group_name,match_no,participant_a_id,participant_b_id,starts_at,
      location,score_a,score_b,status,winner_id,created_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
    [
      id,
      input.sportId,
      input.round,
      input.groupName,
      input.matchNo,
      input.participantAId,
      input.participantBId,
      input.startsAt,
      input.location,
      null,
      null,
      input.completed ? 'COMPLETED' : 'SCHEDULED',
      input.winnerId ?? null,
      now,
      now,
    ],
  )
  return id
}

async function loadMatches(database: AppDatabase, sportId: string) {
  return database.all<MatchRow>(
    'SELECT * FROM tournament_matches WHERE sport_id=? ORDER BY round ASC, match_no ASC',
    [sportId],
  )
}

async function generateRoundRobin(
  database: AppDatabase,
  tournament: TournamentRow,
  sport: SportRow,
  participants: ParticipantRow[],
  groupName: string | null = null,
) {
  const rounds = roundRobinRounds(participants)
  let matchNo = 1
  let slot = 0
  for (let roundIndex = 0; roundIndex < rounds.length; roundIndex += 1) {
    for (const [first, second] of rounds[roundIndex] ?? []) {
      await createMatch(database, {
        sportId: sport.id,
        round: roundIndex + 1,
        groupName,
        matchNo,
        participantAId: first.id,
        participantBId: second.id,
        startsAt: slotTime(tournament.starts_at, slot),
        location: tournament.location,
      })
      matchNo += 1
      slot += 1
    }
  }
}

async function createKnockoutRound(
  database: AppDatabase,
  tournament: TournamentRow,
  sport: SportRow,
  participants: ParticipantRow[],
  round: number,
  groupName: string | null = null,
) {
  if (participants.length < 2)
    throw new TournamentError(400, 'Cần ít nhất 2 đội/cá nhân để tạo lịch loại trực tiếp.')
  const lastMatches = await loadMatches(database, sport.id)
  const slotBase = lastMatches.length
  let matchNo = 1
  for (let index = 0; index < participants.length; index += 2) {
    const first = participants[index]
    const second = participants[index + 1] ?? null
    if (!first) continue
    await createMatch(database, {
      sportId: sport.id,
      round,
      groupName,
      matchNo,
      participantAId: first.id,
      participantBId: second?.id ?? null,
      startsAt: slotTime(tournament.starts_at, slotBase + matchNo - 1),
      location: tournament.location,
      completed: !second,
      winnerId: second ? null : first.id,
    })
    matchNo += 1
  }
}

async function advanceKnockout(
  database: AppDatabase,
  tournament: TournamentRow,
  sport: SportRow,
  participants: ParticipantRow[],
  groupName: string | null = null,
) {
  const allMatches = await loadMatches(database, sport.id)
  const matches = groupName
    ? allMatches.filter((match) => match.group_name === groupName)
    : allMatches
  if (matches.length === 0) {
    await createKnockoutRound(database, tournament, sport, participants, 1, groupName)
    return 'Đã tạo vòng 1.'
  }
  const maxRound = Math.max(...matches.map((match) => Number(match.round)))
  const current = matches.filter((match) => Number(match.round) === maxRound)
  if (current.some((match) => match.status !== 'COMPLETED'))
    throw new TournamentError(409, 'Còn trận ở vòng hiện tại chưa có kết quả.', 'ROUND_INCOMPLETE')
  const winners = current
    .slice()
    .sort((left, right) => Number(left.match_no) - Number(right.match_no))
    .map((match) => participants.find((item) => item.id === match.winner_id))
    .filter((item): item is ParticipantRow => Boolean(item))
  if (winners.length <= 1) return 'Giải đã hoàn tất.'
  await createKnockoutRound(database, tournament, sport, winners, maxRound + 1, groupName)
  return `Đã tạo vòng ${maxRound + 1}.`
}

async function generateGroupKnockout(
  database: AppDatabase,
  tournament: TournamentRow,
  sport: SportRow,
  participants: ParticipantRow[],
) {
  const allMatches = await loadMatches(database, sport.id)
  if (allMatches.length === 0) {
    if (participants.length < 4)
      throw new TournamentError(
        400,
        'Thể thức vòng bảng + loại trực tiếp cần ít nhất 4 đội/cá nhân.',
      )
    const groups: ParticipantRow[][] = [[], []]
    participants.forEach((participant, index) => {
      groups[index % 2 === 0 ? 0 : 1]?.push(participant)
    })
    let slot = 0
    for (let groupIndex = 0; groupIndex < groups.length; groupIndex += 1) {
      const group = groups[groupIndex] ?? []
      const rounds = roundRobinRounds(group)
      let matchNo = 1
      for (let roundIndex = 0; roundIndex < rounds.length; roundIndex += 1) {
        for (const [first, second] of rounds[roundIndex] ?? []) {
          await createMatch(database, {
            sportId: sport.id,
            round: roundIndex + 1,
            groupName: groupIndex === 0 ? 'A' : 'B',
            matchNo,
            participantAId: first.id,
            participantBId: second.id,
            startsAt: slotTime(tournament.starts_at, slot),
            location: tournament.location,
          })
          matchNo += 1
          slot += 1
        }
      }
    }
    return 'Đã tạo vòng bảng.'
  }

  const groupMatches = allMatches.filter((match) => match.group_name !== 'KNOCKOUT')
  const knockoutMatches = allMatches.filter((match) => match.group_name === 'KNOCKOUT')
  if (knockoutMatches.length > 0)
    return advanceKnockout(database, tournament, sport, participants, 'KNOCKOUT')
  if (groupMatches.some((match) => match.status !== 'COMPLETED'))
    throw new TournamentError(409, 'Còn trận vòng bảng chưa có kết quả.', 'ROUND_INCOMPLETE')

  const groupA = participants.filter((participant) =>
    groupMatches.some(
      (match) =>
        match.group_name === 'A' &&
        [match.participant_a_id, match.participant_b_id].includes(participant.id),
    ),
  )
  const groupB = participants.filter((participant) =>
    groupMatches.some(
      (match) =>
        match.group_name === 'B' &&
        [match.participant_a_id, match.participant_b_id].includes(participant.id),
    ),
  )
  const standingsA = buildStandings(
    groupA,
    groupMatches.filter((match) => match.group_name === 'A'),
  )
  const standingsB = buildStandings(
    groupB,
    groupMatches.filter((match) => match.group_name === 'B'),
  )
  const semifinalists = [
    participants.find((item) => item.id === standingsA[0]?.participantId),
    participants.find((item) => item.id === standingsB[1]?.participantId),
    participants.find((item) => item.id === standingsB[0]?.participantId),
    participants.find((item) => item.id === standingsA[1]?.participantId),
  ].filter((item): item is ParticipantRow => Boolean(item))
  if (semifinalists.length < 4)
    throw new TournamentError(400, 'Vòng bảng chưa đủ kết quả để chọn 4 đội vào bán kết.')
  const round = Math.max(...groupMatches.map((match) => Number(match.round))) + 1
  const lastSlot = groupMatches.length
  let matchNo = 1
  for (let index = 0; index < semifinalists.length; index += 2) {
    await createMatch(database, {
      sportId: sport.id,
      round,
      groupName: 'KNOCKOUT',
      matchNo,
      participantAId: semifinalists[index]?.id ?? null,
      participantBId: semifinalists[index + 1]?.id ?? null,
      startsAt: slotTime(tournament.starts_at, lastSlot + matchNo - 1),
      location: tournament.location,
    })
    matchNo += 1
  }
  return 'Đã tạo bán kết.'
}

async function generateSwiss(
  database: AppDatabase,
  tournament: TournamentRow,
  sport: SportRow,
  participants: ParticipantRow[],
) {
  if (participants.length < 2) throw new TournamentError(400, 'Cần ít nhất 2 đội/cá nhân.')
  const matches = await loadMatches(database, sport.id)
  const maxRounds = Math.max(1, Math.ceil(Math.log2(participants.length)))
  if (matches.length === 0) {
    await createSwissRound(database, tournament, sport, participants, [], 1)
    return 'Đã tạo vòng 1.'
  }
  const maxRound = Math.max(...matches.map((match) => Number(match.round)))
  const current = matches.filter((match) => Number(match.round) === maxRound)
  if (current.some((match) => match.status !== 'COMPLETED'))
    throw new TournamentError(409, 'Còn trận ở vòng hiện tại chưa có kết quả.', 'ROUND_INCOMPLETE')
  if (maxRound >= maxRounds) return 'Đã đủ số vòng Thụy Sĩ.'
  await createSwissRound(database, tournament, sport, participants, matches, maxRound + 1)
  return `Đã tạo vòng ${maxRound + 1}.`
}

async function createSwissRound(
  database: AppDatabase,
  tournament: TournamentRow,
  sport: SportRow,
  participants: ParticipantRow[],
  previousMatches: MatchRow[],
  round: number,
) {
  const standings = buildStandings(participants, previousMatches)
  const ordered = standings
    .map((row) => participants.find((participant) => participant.id === row.participantId))
    .filter((participant): participant is ParticipantRow => Boolean(participant))
  const used = new Set<string>()
  const pastOpponents = new Map<string, Set<string>>()
  for (const match of previousMatches) {
    if (!match.participant_a_id || !match.participant_b_id) continue
    const a = pastOpponents.get(match.participant_a_id) ?? new Set<string>()
    a.add(match.participant_b_id)
    pastOpponents.set(match.participant_a_id, a)
    const b = pastOpponents.get(match.participant_b_id) ?? new Set<string>()
    b.add(match.participant_a_id)
    pastOpponents.set(match.participant_b_id, b)
  }
  let matchNo = 1
  const slotBase = previousMatches.length
  for (const participant of ordered) {
    if (used.has(participant.id)) continue
    used.add(participant.id)
    const opponent =
      ordered.find(
        (candidate) =>
          !used.has(candidate.id) &&
          !(pastOpponents.get(participant.id)?.has(candidate.id) ?? false),
      ) ?? ordered.find((candidate) => !used.has(candidate.id))
    if (opponent) {
      used.add(opponent.id)
      await createMatch(database, {
        sportId: sport.id,
        round,
        groupName: null,
        matchNo,
        participantAId: participant.id,
        participantBId: opponent.id,
        startsAt: slotTime(tournament.starts_at, slotBase + matchNo - 1),
        location: tournament.location,
      })
    } else {
      await createMatch(database, {
        sportId: sport.id,
        round,
        groupName: null,
        matchNo,
        participantAId: participant.id,
        participantBId: null,
        startsAt: slotTime(tournament.starts_at, slotBase + matchNo - 1),
        location: tournament.location,
        completed: true,
        winnerId: participant.id,
      })
    }
    matchNo += 1
  }
}

const sportInput = z.object({
  name: z.string().trim().min(2).max(80),
  participantType: z.enum(PARTICIPANT_TYPES),
  format: z.enum(FORMATS),
  teamSize: z.number().int().min(1).max(50).default(1),
  maxParticipants: z.number().int().min(2).max(512).optional(),
})

const imageUrlInput = z
  .string()
  .max(500)
  .regex(/^\/uploads\/[A-Za-z0-9._-]+$/, 'Đường dẫn ảnh không hợp lệ.')

const tournamentInput = z.object({
  name: z.string().trim().min(3).max(160),
  description: z.string().trim().min(10).max(5000),
  scope: z.enum(['COMPANY', 'CLUB']),
  kind: z.enum(['SPORTS_FESTIVAL', 'FOLK_GAMES']).default('SPORTS_FESTIVAL'),
  clubId: z.string().trim().min(1).optional(),
  location: z.string().trim().min(2).max(200),
  registrationDeadline: z.string().datetime({ offset: true }),
  startsAt: z.string().datetime({ offset: true }),
  endsAt: z.string().datetime({ offset: true }),
  imageUrl: imageUrlInput.nullable().optional(),
  sports: z.array(sportInput).min(1).max(10),
})
const tournamentUpdateInput = z.object({
  name: z.string().trim().min(3).max(160).optional(),
  description: z.string().trim().min(10).max(5000).optional(),
  location: z.string().trim().min(2).max(200).optional(),
  registrationDeadline: z.string().datetime({ offset: true }).optional(),
  startsAt: z.string().datetime({ offset: true }).optional(),
  endsAt: z.string().datetime({ offset: true }).optional(),
  status: z.enum(['REGISTRATION', 'ONGOING', 'COMPLETED', 'CANCELLED']).optional(),
  imageUrl: imageUrlInput.nullable().optional(),
})

const registerInput = z.object({
  teamName: z.string().trim().min(2).max(80).optional(),
  memberEmployeeIds: z.array(z.string().trim().min(1).max(40)).max(49).optional(),
})

const memberInput = z.object({ employeeCode: z.string().trim().min(1).max(40) })

const scoreInput = z.object({
  scoreA: z.number().int().min(0).max(1000),
  scoreB: z.number().int().min(0).max(1000),
})

export function registerTournamentRoutes(app: Express, database: AppDatabase) {
  app.get(
    '/api/tournaments',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const isAdminOrHr = auth.roles.includes('ADMIN') || auth.roles.includes('HR') ? 1 : 0
      const rows = await database.all<TournamentRow>(
        `SELECT t.*, c.name AS club_name,
                (SELECT COUNT(*) FROM tournament_sports s WHERE s.tournament_id=t.id) AS sport_count
           FROM tournaments t
           LEFT JOIN clubs c ON c.id=t.club_id
          WHERE (t.club_id IS NULL OR ? = 1 OR COALESCE(c.visibility, 'PUBLIC') = 'PUBLIC' OR c.leader_user_id = ?
                 OR EXISTS (SELECT 1 FROM club_memberships m WHERE m.club_id = c.id AND m.user_id = ?))
          ORDER BY t.starts_at DESC`,
        [isAdminOrHr, auth.id, auth.id],
      )
      response.json({
        data: rows.map((row) => ({
          ...mapTournament(row),
          sportCount: Number(row.sport_count ?? 0),
        })),
      })
    }),
  )

  app.get(
    '/api/tournaments/:id',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const tournament = await loadTournament(database, String(request.params.id))
      if (!tournament)
        throw new TournamentError(404, 'Không tìm thấy giải đấu.', 'TOURNAMENT_NOT_FOUND')
      if (tournament.club_id) {
        const club = await database.get<{ visibility: string | null; leader_user_id: string | null }>(
          'SELECT visibility, leader_user_id FROM clubs WHERE id=?',
          [tournament.club_id],
        )
        const isAdminOrHr = auth.roles.includes('ADMIN') || auth.roles.includes('HR')
        if (club && (club.visibility ?? 'PUBLIC') === 'PRIVATE' && !isAdminOrHr && club.leader_user_id !== auth.id) {
          const isMember = await database.get(
            'SELECT 1 AS found FROM club_memberships WHERE club_id=? AND user_id=?',
            [tournament.club_id, auth.id],
          )
          if (!isMember) {
            throw new TournamentError(
              403,
              'Giải đấu này thuộc CLB hoạt động riêng tư. Chỉ thành viên CLB mới có thể truy cập.',
              'PRIVATE_CLUB',
            )
          }
        }
      }
      const access = await permissions(database, auth, tournament)
      const sports = await database.all<SportRow>(
        'SELECT * FROM tournament_sports WHERE tournament_id=? ORDER BY created_at ASC',
        [tournament.id],
      )
      const sportIds = sports.map((sport) => sport.id)
      const participants = sportIds.length
        ? await database.all<ParticipantRow>(
            `SELECT p.*, u.full_name AS individual_name, u.employee_id AS individual_code
               FROM tournament_participants p LEFT JOIN users u ON u.id=p.user_id
              WHERE p.sport_id IN (${sportIds.map(() => '?').join(',')})
              ORDER BY p.created_at ASC`,
            sportIds,
          )
        : []
      const teamMembers = await loadTeamMembers(
        database,
        participants.filter((item) => item.kind === 'TEAM').map((item) => item.id),
      )
      const matches = sportIds.length
        ? await database.all<MatchRow>(
            `SELECT * FROM tournament_matches
              WHERE sport_id IN (${sportIds.map(() => '?').join(',')})
              ORDER BY round ASC, match_no ASC`,
            sportIds,
          )
        : []
      const names = new Map(
        participants.map((participant) => [participant.id, participantName(participant)]),
      )
      response.json({
        data: {
          ...mapTournament(tournament),
          ...access,
          sports: sports.map((sport) => {
            const sportParticipants = participants.filter((item) => item.sport_id === sport.id)
            const sportMatches = matches.filter((match) => match.sport_id === sport.id)
            return {
              ...mapSport(sport),
              registrationOpen: access.canRegister && sportMatches.length === 0,
              participants: sportParticipants.map((participant) => ({
                id: participant.id,
                kind: participant.kind,
                name: participantName(participant),
                employeeId: participant.individual_code ?? null,
                captainUserId: participant.captain_user_id,
                status: participant.status,
                members: teamMembers
                  .filter((member) => member.participant_id === participant.id)
                  .map((member) => ({
                    id: member.user_id,
                    name: member.full_name,
                    employeeId: member.employee_id,
                    role: member.role,
                  })),
              })),
              matches: sportMatches.map((match) => mapMatch(match, names)),
              standings:
                sport.format === 'KNOCKOUT'
                  ? []
                  : buildStandings(
                      sportParticipants,
                      sportMatches.filter((match) => match.group_name !== 'KNOCKOUT'),
                    ),
            }
          }),
        },
      })
    }),
  )

  app.post(
    '/api/tournaments',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const parsed = tournamentInput.safeParse(request.body)
      if (!parsed.success)
        throw new TournamentError(400, 'Thông tin giải đấu không hợp lệ.', 'VALIDATION_ERROR')
      const input = parsed.data
      if (
        input.kind === 'FOLK_GAMES' &&
        input.sports.some((sport) => !FOLK_GAME_FORMATS.includes(sport.format))
      )
        throw new TournamentError(
          400,
          'Trò chơi nhân gian chỉ hỗ trợ thể thức Loại trực tiếp hoặc Vòng tròn.',
          'VALIDATION_ERROR',
        )
      if (new Date(input.endsAt) <= new Date(input.startsAt))
        throw new TournamentError(
          400,
          'Thời gian kết thúc phải sau thời gian bắt đầu.',
          'INVALID_DATE_RANGE',
        )
      if (new Date(input.startsAt) < new Date(input.registrationDeadline))
        throw new TournamentError(
          400,
          'Hạn đăng ký phải trước hoặc bằng ngày bắt đầu.',
          'INVALID_DATE_RANGE',
        )

      let club: { id: string; leader_user_id: string | null } | undefined
      if (input.scope === 'CLUB') {
        if (!input.clubId)
          throw new TournamentError(400, 'Giải CLB phải chọn câu lạc bộ.', 'CLUB_REQUIRED')
        club = await database.get<{ id: string; leader_user_id: string | null }>(
          'SELECT id,leader_user_id FROM clubs WHERE id=?',
          [input.clubId],
        )
        if (!club) throw new TournamentError(404, 'Không tìm thấy câu lạc bộ.', 'CLUB_NOT_FOUND')
        if (
          !auth.roles.includes('ADMIN') &&
          !(auth.roles.includes('CLUB_LEADER') && club.leader_user_id === auth.id)
        )
          throw new TournamentError(403, 'Bạn không có quyền tạo giải cho CLB này.', 'FORBIDDEN')
      } else if (!auth.roles.some((role) => role === 'HR' || role === 'ADMIN')) {
        throw new TournamentError(403, 'Chỉ HR/ADMIN được tạo giải toàn công ty.', 'FORBIDDEN')
      }

      const id = `tournament-${randomUUID()}`
      const now = nowIso()
      await database.run(
        `INSERT INTO tournaments
         (id,name,description,scope,kind,club_id,location,registration_deadline,starts_at,ends_at,status,image_url,created_by,created_at)
         VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
        [
          id,
          input.name,
          input.description,
          input.scope,
          input.kind,
          input.scope === 'CLUB' ? (input.clubId ?? null) : null,
          input.location,
          input.registrationDeadline,
          input.startsAt,
          input.endsAt,
          'REGISTRATION',
          input.imageUrl ?? null,
          auth.id,
          now,
        ],
      )
      for (const sport of input.sports) {
        await database.run(
          `INSERT INTO tournament_sports
           (id,tournament_id,name,participant_type,format,team_size,max_participants,created_at)
           VALUES (?,?,?,?,?,?,?,?)`,
          [
            `sport-${randomUUID()}`,
            id,
            sport.name,
            sport.participantType,
            sport.format,
            sport.participantType === 'TEAM' ? Math.max(1, sport.teamSize) : 1,
            sport.maxParticipants ?? null,
            now,
          ],
        )
      }
      const row = await loadTournament(database, id)
      response.status(201).json({ data: mapTournament(row!) })
    }),
  )

  app.post(
    '/api/tournaments/:id/sports/:sportId/register',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const tournament = await loadTournament(database, String(request.params.id))
      if (!tournament)
        throw new TournamentError(404, 'Không tìm thấy giải đấu.', 'TOURNAMENT_NOT_FOUND')
      const access = await permissions(database, auth, tournament)
      if (!access.canRegister)
        throw new TournamentError(
          403,
          'Giải đã đóng đăng ký hoặc bạn không đủ điều kiện.',
          'REGISTRATION_CLOSED',
        )
      const sport = await loadSport(database, tournament.id, String(request.params.sportId))
      if (!sport) throw new TournamentError(404, 'Không tìm thấy môn thi đấu.', 'SPORT_NOT_FOUND')
      const scheduled = await database.get<{ count: number }>(
        'SELECT COUNT(*) AS count FROM tournament_matches WHERE sport_id=?',
        [sport.id],
      )
      if (scheduled && Number(scheduled.count) > 0)
        throw new TournamentError(
          409,
          'Môn này đã tạo lịch nên đã đóng đăng ký.',
          'REGISTRATION_CLOSED',
        )
      const parsed = registerInput.safeParse(request.body ?? {})
      if (!parsed.success)
        throw new TournamentError(400, 'Thông tin đăng ký không hợp lệ.', 'VALIDATION_ERROR')
      const active = await database.all<ParticipantRow>(
        "SELECT * FROM tournament_participants WHERE sport_id=? AND status='APPROVED'",
        [sport.id],
      )
      if (sport.max_participants !== null && active.length >= Number(sport.max_participants))
        throw new TournamentError(409, 'Môn thi đấu đã đủ số lượng đăng ký.', 'FULL')

      const memberCodes = parsed.data.memberEmployeeIds ?? []
      if (sport.participant_type === 'INDIVIDUAL') {
        if (active.some((participant) => participant.user_id === auth.id))
          throw new TournamentError(409, 'Bạn đã đăng ký môn này.', 'ALREADY_REGISTERED')
        const id = `participant-${randomUUID()}`
        await database.run(
          `INSERT INTO tournament_participants
           (id,sport_id,kind,user_id,team_name,captain_user_id,status,created_at)
           VALUES (?,?,?,?,?,?,?,?)`,
          [id, sport.id, 'INDIVIDUAL', auth.id, null, null, 'APPROVED', nowIso()],
        )
        return response.status(201).json({
          data: { id, kind: 'INDIVIDUAL', name: auth.employeeId, status: 'APPROVED' },
        })
      }

      if (!parsed.data.teamName)
        throw new TournamentError(400, 'Vui lòng nhập tên đội.', 'TEAM_NAME_REQUIRED')
      const teamCount = active.length
      if (sport.max_participants !== null && teamCount >= Number(sport.max_participants))
        throw new TournamentError(409, 'Môn thi đấu đã đủ số lượng đội.', 'FULL')
      if (memberCodes.length + 1 > Number(sport.team_size))
        throw new TournamentError(400, 'Số thành viên vượt quá quy định của môn.', 'TEAM_TOO_LARGE')

      const resolvedMembers: Array<{ id: string }> = []
      const seen = new Set<string>([auth.id])
      for (const code of memberCodes) {
        const user = await database.get<{ id: string }>(
          'SELECT id FROM users WHERE employee_id=?',
          [code.toUpperCase()],
        )
        if (!user)
          throw new TournamentError(404, `Không tìm thấy nhân viên ${code}.`, 'USER_NOT_FOUND')
        if (!seen.has(user.id)) {
          seen.add(user.id)
          resolvedMembers.push(user)
        }
      }
      const memberIds = resolvedMembers.map((member) => member.id)
      const conflict = await database.get(
        `SELECT 1 AS found FROM tournament_team_members m
           JOIN tournament_participants p ON p.id=m.participant_id
          WHERE p.sport_id=? AND p.status='APPROVED'
            AND m.user_id IN (?,${memberIds.map(() => '?').join(',') || "''"})
          LIMIT 1`,
        [sport.id, auth.id, ...memberIds],
      )
      if (conflict)
        throw new TournamentError(
          409,
          'Một thành viên đã thuộc đội khác trong môn này.',
          'ALREADY_IN_TEAM',
        )
      const participantId = `participant-${randomUUID()}`
      const now = nowIso()
      await database.transaction(async (transaction) => {
        await transaction.run(
          `INSERT INTO tournament_participants
           (id,sport_id,kind,user_id,team_name,captain_user_id,status,created_at)
           VALUES (?,?,?,?,?,?,?,?)`,
          [participantId, sport.id, 'TEAM', null, parsed.data.teamName, auth.id, 'APPROVED', now],
        )
        await transaction.run(
          `INSERT INTO tournament_team_members (id,participant_id,user_id,role,added_at)
           VALUES (?,?,?,?,?)`,
          [`member-${randomUUID()}`, participantId, auth.id, 'CAPTAIN', now],
        )
        for (const member of resolvedMembers) {
          await transaction.run(
            `INSERT INTO tournament_team_members (id,participant_id,user_id,role,added_at)
             VALUES (?,?,?,?,?)`,
            [`member-${randomUUID()}`, participantId, member.id, 'MEMBER', now],
          )
        }
      })
      response.status(201).json({
        data: {
          id: participantId,
          kind: 'TEAM',
          name: parsed.data.teamName,
          status: 'APPROVED',
        },
      })
    }),
  )

  app.post(
    '/api/tournaments/participants/:participantId/members',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const parsed = memberInput.safeParse(request.body)
      if (!parsed.success)
        throw new TournamentError(400, 'Mã nhân viên không hợp lệ.', 'VALIDATION_ERROR')
      const participant = await database.get<
        ParticipantRow & { tournament_id: string; format: TournamentFormat; team_size: number }
      >(
        `SELECT p.*, s.tournament_id, s.format, s.team_size
           FROM tournament_participants p JOIN tournament_sports s ON s.id=p.sport_id
          WHERE p.id=?`,
        [String(request.params.participantId)],
      )
      if (!participant || participant.kind !== 'TEAM')
        throw new TournamentError(404, 'Không tìm thấy đội.', 'TEAM_NOT_FOUND')
      const tournament = await loadTournament(database, participant.tournament_id)
      if (!tournament)
        throw new TournamentError(404, 'Không tìm thấy giải.', 'TOURNAMENT_NOT_FOUND')
      const access = await permissions(database, auth, tournament)
      if (participant.captain_user_id !== auth.id && !access.canManage)
        throw new TournamentError(403, 'Chỉ đội trưởng hoặc BTC được thêm thành viên.', 'FORBIDDEN')
      // Sau khi giải đóng đăng ký hoặc đã sinh lịch, đội không được thay đổi thành viên.
      if (tournament.status !== 'REGISTRATION')
        throw new TournamentError(409, 'Giải đã đóng đăng ký.', 'REGISTRATION_CLOSED')
      const registrationDeadline = new Date(tournament.registration_deadline).getTime()
      if (!Number.isFinite(registrationDeadline) || registrationDeadline <= Date.now())
        throw new TournamentError(409, 'Giải đã hết hạn đăng ký.', 'REGISTRATION_CLOSED')
      const scheduledMatches = await database.get<{ count: number }>(
        'SELECT COUNT(*) AS count FROM tournament_matches WHERE sport_id=?',
        [participant.sport_id],
      )
      if (scheduledMatches && Number(scheduledMatches.count) > 0)
        throw new TournamentError(
          409,
          'Môn này đã tạo lịch nên đã đóng đăng ký.',
          'REGISTRATION_CLOSED',
        )
      const user = await database.get<{ id: string; full_name: string; employee_id: string }>(
        'SELECT id,full_name,employee_id FROM users WHERE employee_id=?',
        [parsed.data.employeeCode.toUpperCase()],
      )
      if (!user) throw new TournamentError(404, 'Không tìm thấy nhân viên.', 'USER_NOT_FOUND')
      const conflict = await database.get(
        `SELECT 1 AS found FROM tournament_team_members m
           JOIN tournament_participants p ON p.id=m.participant_id
          WHERE p.sport_id=? AND p.status='APPROVED' AND m.user_id=? LIMIT 1`,
        [participant.sport_id, user.id],
      )
      if (conflict)
        throw new TournamentError(
          409,
          'Nhân viên đã thuộc một đội trong môn này.',
          'ALREADY_IN_TEAM',
        )
      const count = await database.get<{ count: number }>(
        'SELECT COUNT(*) AS count FROM tournament_team_members WHERE participant_id=?',
        [participant.id],
      )
      if (count && Number(count.count) >= Number(participant.team_size))
        throw new TournamentError(400, 'Đội đã đủ thành viên.', 'TEAM_FULL')
      await database.run(
        `INSERT INTO tournament_team_members (id,participant_id,user_id,role,added_at)
         VALUES (?,?,?,?,?)`,
        [`member-${randomUUID()}`, participant.id, user.id, 'MEMBER', nowIso()],
      )
      response.status(201).json({
        data: { id: user.id, name: user.full_name, employeeId: user.employee_id, role: 'MEMBER' },
      })
    }),
  )

  app.post(
    '/api/tournaments/:id/sports/:sportId/generate',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const tournament = await loadTournament(database, String(request.params.id))
      if (!tournament)
        throw new TournamentError(404, 'Không tìm thấy giải.', 'TOURNAMENT_NOT_FOUND')
      const access = await permissions(database, auth, tournament)
      if (!access.canManage)
        throw new TournamentError(403, 'Chỉ BTC được tạo lịch thi đấu.', 'FORBIDDEN')
      const sport = await loadSport(database, tournament.id, String(request.params.sportId))
      if (!sport) throw new TournamentError(404, 'Không tìm thấy môn thi đấu.', 'SPORT_NOT_FOUND')
      const participants = (await loadParticipants(database, sport.id)).filter(
        (participant) => participant.status === 'APPROVED',
      )
      let message: string
      if (sport.format === 'ROUND_ROBIN') {
        const existing = await loadMatches(database, sport.id)
        if (existing.length > 0)
          throw new TournamentError(409, 'Môn này đã có lịch thi đấu.', 'SCHEDULE_EXISTS')
        if (participants.length < 2)
          throw new TournamentError(400, 'Cần ít nhất 2 đội/cá nhân.', 'NOT_ENOUGH_PARTICIPANTS')
        await generateRoundRobin(database, tournament, sport, participants)
        message = 'Đã tạo lịch vòng tròn.'
      } else if (sport.format === 'KNOCKOUT') {
        message = await advanceKnockout(database, tournament, sport, participants)
      } else if (sport.format === 'GROUP_KNOCKOUT') {
        message = await generateGroupKnockout(database, tournament, sport, participants)
      } else {
        message = await generateSwiss(database, tournament, sport, participants)
      }
      await database.run("UPDATE tournaments SET status='ONGOING' WHERE id=?", [tournament.id])
      response.json({ data: { message } })
    }),
  )

  app.patch(
    '/api/tournaments/matches/:matchId',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const match = await database.get<
        MatchRow & { tournament_id: string; format: TournamentFormat }
      >(
        `SELECT m.*, s.tournament_id, s.format FROM tournament_matches m
           JOIN tournament_sports s ON s.id=m.sport_id WHERE m.id=?`,
        [String(request.params.matchId)],
      )
      if (!match) throw new TournamentError(404, 'Không tìm thấy trận đấu.', 'MATCH_NOT_FOUND')
      const tournament = await loadTournament(database, match.tournament_id)
      if (!tournament)
        throw new TournamentError(404, 'Không tìm thấy giải.', 'TOURNAMENT_NOT_FOUND')
      const access = await permissions(database, auth, tournament)
      if (!access.canManage)
        throw new TournamentError(403, 'Chỉ BTC được cập nhật kết quả.', 'FORBIDDEN')
      const parsed = scoreInput.safeParse(request.body)
      if (!parsed.success) throw new TournamentError(400, 'Tỷ số không hợp lệ.', 'VALIDATION_ERROR')
      if (
        (match.format === 'KNOCKOUT' || match.group_name === 'KNOCKOUT') &&
        parsed.data.scoreA === parsed.data.scoreB
      )
        throw new TournamentError(400, 'Trận loại trực tiếp phải có đội thắng.', 'DRAW_NOT_ALLOWED')
      const winnerId =
        parsed.data.scoreA === parsed.data.scoreB
          ? null
          : parsed.data.scoreA > parsed.data.scoreB
            ? match.participant_a_id
            : match.participant_b_id
      await database.run(
        `UPDATE tournament_matches
            SET score_a=?,score_b=?,status='COMPLETED',winner_id=?,updated_at=? WHERE id=?`,
        [parsed.data.scoreA, parsed.data.scoreB, winnerId, nowIso(), match.id],
      )
      response.json({
        data: { id: match.id, scoreA: parsed.data.scoreA, scoreB: parsed.data.scoreB },
      })
    }),
  )

  app.patch(
    '/api/tournaments/:id',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const tournament = await loadTournament(database, String(request.params.id))
      if (!tournament)
        throw new TournamentError(404, 'Không tìm thấy giải đấu.', 'TOURNAMENT_NOT_FOUND')
      const access = await permissions(database, auth, tournament)
      if (!access.canManage)
        throw new TournamentError(403, 'Chỉ BTC được sửa giải đấu.', 'FORBIDDEN')
      const parsed = tournamentUpdateInput.safeParse(request.body)
      if (!parsed.success)
        throw new TournamentError(400, 'Thông tin giải đấu không hợp lệ.', 'VALIDATION_ERROR')
      const input = parsed.data
      const nextStart = input.startsAt ?? tournament.starts_at
      const nextEnd = input.endsAt ?? tournament.ends_at
      const nextDeadline = input.registrationDeadline ?? tournament.registration_deadline
      if (new Date(nextEnd) <= new Date(nextStart))
        throw new TournamentError(
          400,
          'Thời gian kết thúc phải sau thời gian bắt đầu.',
          'INVALID_DATE_RANGE',
        )
      if (new Date(nextDeadline) > new Date(nextStart))
        throw new TournamentError(
          400,
          'Hạn đăng ký phải trước hoặc bằng ngày bắt đầu.',
          'INVALID_DATE_RANGE',
        )
      const columns: Array<[string, unknown]> = []
      if (input.name !== undefined) columns.push(['name', input.name])
      if (input.description !== undefined) columns.push(['description', input.description])
      if (input.location !== undefined) columns.push(['location', input.location])
      if (input.registrationDeadline !== undefined)
        columns.push(['registration_deadline', input.registrationDeadline])
      if (input.startsAt !== undefined) columns.push(['starts_at', input.startsAt])
      if (input.endsAt !== undefined) columns.push(['ends_at', input.endsAt])
      if (input.status !== undefined) columns.push(['status', input.status])
      if (input.imageUrl !== undefined) columns.push(['image_url', input.imageUrl])
      if (columns.length > 0)
        await database.run(
          `UPDATE tournaments SET ${columns.map(([column]) => `${column}=?`).join(',')} WHERE id=?`,
          [...columns.map(([, value]) => value), tournament.id],
        )
      response.json({ data: mapTournament((await loadTournament(database, tournament.id))!) })
    }),
  )

  app.delete(
    '/api/tournaments/:id',
    requireAuth,
    route(async (request, response) => {
      const auth = getAuth(request)
      const tournament = await loadTournament(database, String(request.params.id))
      if (!tournament)
        throw new TournamentError(404, 'Không tìm thấy giải đấu.', 'TOURNAMENT_NOT_FOUND')
      const access = await permissions(database, auth, tournament)
      if (!access.canManage)
        throw new TournamentError(403, 'Chỉ BTC được xóa giải đấu.', 'FORBIDDEN')
      await database.transaction(async (transaction) => {
        await transaction.run(
          `DELETE FROM tournament_team_members WHERE participant_id IN
             (SELECT id FROM tournament_participants WHERE sport_id IN
               (SELECT id FROM tournament_sports WHERE tournament_id=?))`,
          [tournament.id],
        )
        await transaction.run(
          `DELETE FROM tournament_matches WHERE sport_id IN
             (SELECT id FROM tournament_sports WHERE tournament_id=?)`,
          [tournament.id],
        )
        await transaction.run(
          `DELETE FROM tournament_participants WHERE sport_id IN
             (SELECT id FROM tournament_sports WHERE tournament_id=?)`,
          [tournament.id],
        )
        await transaction.run('DELETE FROM tournament_sports WHERE tournament_id=?', [
          tournament.id,
        ])
        await transaction.run('DELETE FROM tournaments WHERE id=?', [tournament.id])
      })
      response.status(204).send()
    }),
  )
}
