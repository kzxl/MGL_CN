export type TournamentScope = 'COMPANY' | 'CLUB'
export type TournamentKind = 'SPORTS_FESTIVAL' | 'FOLK_GAMES'
export type TournamentStatus = 'REGISTRATION' | 'ONGOING' | 'COMPLETED' | 'CANCELLED'
export type ParticipantType = 'INDIVIDUAL' | 'TEAM'
export type TournamentFormat = 'ROUND_ROBIN' | 'KNOCKOUT' | 'GROUP_KNOCKOUT' | 'SWISS'

export const TOURNAMENT_KIND_LABELS: Record<TournamentKind, string> = {
  SPORTS_FESTIVAL: 'Hội thao',
  FOLK_GAMES: 'Trò chơi nhân gian',
}

export const TOURNAMENT_FORMAT_LABELS: Record<TournamentFormat, string> = {
  ROUND_ROBIN: 'Vòng tròn (Round Robin)',
  KNOCKOUT: 'Loại trực tiếp (Knockout)',
  GROUP_KNOCKOUT: 'Vòng bảng + Loại trực tiếp',
  SWISS: 'Thụy Sĩ (Swiss-system)',
}

/** Trò chơi nhân gian mặc định loại trực tiếp, vẫn cho vòng tròn khi ít đội. */
export const FOLK_GAME_FORMATS: readonly TournamentFormat[] = ['KNOCKOUT', 'ROUND_ROBIN']

export function formatsForTournamentKind(kind: TournamentKind): readonly TournamentFormat[] {
  return kind === 'FOLK_GAMES'
    ? FOLK_GAME_FORMATS
    : (Object.keys(TOURNAMENT_FORMAT_LABELS) as TournamentFormat[])
}

export function defaultFormatForTournamentKind(kind: TournamentKind): TournamentFormat {
  return kind === 'FOLK_GAMES' ? 'KNOCKOUT' : 'ROUND_ROBIN'
}

export const TOURNAMENT_STATUS_LABELS: Record<TournamentStatus, string> = {
  REGISTRATION: 'Đang đăng ký',
  ONGOING: 'Đang diễn ra',
  COMPLETED: 'Đã kết thúc',
  CANCELLED: 'Đã hủy',
}

export interface TournamentMatch {
  id: string
  round: number
  groupName: string | null
  matchNo: number
  participantAId: string | null
  participantBId: string | null
  participantAName: string
  participantBName: string
  startsAt: string | null
  location: string | null
  scoreA: number | null
  scoreB: number | null
  status: 'SCHEDULED' | 'COMPLETED'
  winnerId: string | null
}

export interface TournamentStanding {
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

export interface TournamentTeamMember {
  id: string
  name: string
  employeeId: string
  role: string
}

export interface TournamentParticipant {
  id: string
  kind: ParticipantType
  name: string
  employeeId: string | null
  captainUserId: string | null
  status: 'PENDING' | 'APPROVED' | 'WITHDRAWN'
  members: TournamentTeamMember[]
}

export interface TournamentSport {
  id: string
  name: string
  participantType: ParticipantType
  format: TournamentFormat
  teamSize: number
  maxParticipants: number | null
  registrationOpen?: boolean
  participants: TournamentParticipant[]
  matches: TournamentMatch[]
  standings: TournamentStanding[]
}

export interface Tournament {
  id: string
  name: string
  description: string
  scope: TournamentScope
  kind: TournamentKind
  clubId: string | null
  clubName: string | null
  location: string
  registrationDeadline: string
  startsAt: string
  endsAt: string
  status: TournamentStatus
  imageUrl?: string | null
  createdAt: string
  sportCount?: number
  canManage?: boolean
  canRegister?: boolean
  sports?: TournamentSport[]
}

export interface TournamentSportInput {
  name: string
  participantType: ParticipantType
  format: TournamentFormat
  teamSize: number
  maxParticipants?: number
}

export interface CreateTournamentInput {
  name: string
  description: string
  scope: TournamentScope
  kind: TournamentKind
  clubId?: string
  location: string
  registrationDeadline: string
  startsAt: string
  endsAt: string
  imageUrl?: string | null
  sports: TournamentSportInput[]
}

export interface UpdateTournamentInput {
  name?: string
  description?: string
  location?: string
  registrationDeadline?: string
  startsAt?: string
  endsAt?: string
  status?: TournamentStatus
  imageUrl?: string | null
}
