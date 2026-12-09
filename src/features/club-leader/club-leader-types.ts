export type LeaderSessionStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED'
export type LeaderAttendanceStatus = 'PRESENT' | 'ABSENT' | 'EXCUSED'

export interface LeaderClub {
  id: string
  name: string
  category: string
  description: string
  leaderName: string
  leaderUserId: string | null
  memberCount: number
  mhcEligible: boolean
  imageUrl?: string | null
  logoUrl?: string | null
  visibility?: 'PUBLIC' | 'PRIVATE'
  inviteCode?: string | null
  myRole?: 'LEADER' | 'DEPUTY'
  pendingRequestCount?: number
}

export interface LeaderSession {
  id: string
  clubId: string
  title: string
  startsAt: string
  endsAt: string
  location: string
  topic: string | null
  coach: string | null
  mhcRequired: boolean
  status: LeaderSessionStatus
}

export interface LeaderSessionInput {
  title: string
  startsAt: string
  endsAt: string
  location: string
  topic?: string
  coach?: string
  mhcRequired?: boolean
}

export interface LeaderSessionUpdateInput extends Partial<LeaderSessionInput> {
  status?: LeaderSessionStatus
}

export interface LeaderMember {
  userId: string
  employeeId: string
  name: string
  department: string
  company: string
  source: 'CLUB' | 'MHC'
  clubRole?: 'LEADER' | 'DEPUTY' | 'MEMBER'
}

export interface ClubJoinRequestItem {
  id: string
  clubId: string
  userId: string
  employeeId: string
  name: string
  department: string
  company: string
  note: string | null
  status: 'PENDING' | 'APPROVED' | 'REJECTED' | 'CANCELLED'
  reviewNote: string | null
  reviewedAt: string | null
  reviewerName: string | null
  createdAt: string
}

export interface LeaderAttendanceMember extends LeaderMember {
  status: LeaderAttendanceStatus | null
  reason: string | null
  attendanceId: string | null
  recordedAt: string | null
}

export interface LeaderAttendanceResponse {
  session: LeaderSession
  data: LeaderAttendanceMember[]
}

export interface LeaderAttendanceInput {
  employeeId: string
  status: LeaderAttendanceStatus
  reason?: string
}
