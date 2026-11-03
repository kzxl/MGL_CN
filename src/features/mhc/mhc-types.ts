export type MhcMemberStatus = 'ACTIVE' | 'LEFT' | 'SUSPENDED'
export type MhcAttendanceStatus = 'PRESENT' | 'ABSENT' | 'EXCUSED'
export type MhcRiskLevel = 'LOW' | 'MEDIUM' | 'HIGH'
export type MhcSessionStatus = 'SCHEDULED' | 'COMPLETED' | 'CANCELLED'

export interface MhcAssignment {
  id: string
  clubId: string
  clubName: string
  category: string
  startedAt: string
  endedAt: string | null
  reason: string | null
}

export interface MhcScreening {
  id: string
  year: number
  riskLevel: string | null
  eligible: boolean
  reason: string | null
  screenedAt: string
}

export interface MhcAttendanceSummary {
  present: number
  absent: number
  excused: number
  total: number
  rate: number
}

export interface MhcMemberProfile {
  id: string
  userId: string
  employeeId: string
  name: string
  email: string
  department: string
  company: string
  jobTitle: string
  status: MhcMemberStatus
  joinedAt: string
  leftAt: string | null
  reasonIn: string | null
  reasonOut: string | null
  sport: string | null
  notes: string | null
  screeningYear: number | null
  sensitiveMasked: boolean
}

export interface MhcEligibleClub {
  id: string
  name: string
  category: string
  description: string
  memberCount: number
}

export interface MhcSession {
  id: string
  clubId: string
  clubName: string
  category: string
  title: string
  startsAt: string
  endsAt: string
  location: string
  topic: string | null
  coach: string | null
  mhcRequired: boolean
  status: MhcSessionStatus
  attendanceStatus: MhcAttendanceStatus | null
  attendanceReason: string | null
}

export interface MhcMeeting {
  id: string
  title: string
  startsAt: string
  endsAt: string
  location: string
  notes: string | null
  status: MhcSessionStatus
  attendanceStatus: MhcAttendanceStatus | null
  attendanceReason: string | null
}

export interface MhcTrainingLog {
  id: string
  userId: string
  employeeId: string
  fullName: string
  department: string
  company: string
  trainingDate: string
  durationMinutes: number
  activity: string
  location: string | null
  notes: string | null
  source: string
  createdAt: string
}

export interface MhcTrainingSummary {
  clubSessionsAttended: number
  meetingsAttended: number
  extraSessions: number
  extraMinutes: number
}

export interface MhcRecentAttendance {
  id: string
  sessionId: string
  sessionTitle: string
  clubName: string
  startsAt: string
  endsAt: string
  status: MhcAttendanceStatus
  reason: string | null
  source: string
}

export interface MhcMe {
  isMember: boolean
  member: MhcMemberProfile | null
  screening: MhcScreening | null
  assignment: MhcAssignment | null
  requiredSelection: boolean
  eligibleClubs: MhcEligibleClub[]
  upcomingSessions: MhcSession[]
  upcomingMeetings: MhcMeeting[]
  recentAttendance: MhcRecentAttendance[]
  recentTrainingLogs: MhcTrainingLog[]
  attendanceSummary: MhcAttendanceSummary
  trainingSummary: MhcTrainingSummary
  points: number
}

export interface AdminMhcMember extends MhcMemberProfile {
  screening: MhcScreening | null
  assignment: MhcAssignment | null
  attendance: MhcAttendanceSummary
}

export interface AdminMhcMembersMeta {
  canViewSensitive: boolean
  total: number
  active: number
}

export interface AdminMhcMembersResponse {
  data: AdminMhcMember[]
  meta: AdminMhcMembersMeta
}

export interface AdminMhcSession extends MhcSession {
  counts: { present: number; absent: number; excused: number }
}

export interface AdminMhcAbsence {
  id: string
  sessionId: string
  sessionTitle: string
  clubId: string
  clubName: string
  startsAt: string
  endsAt: string
  employeeId: string
  name: string
  department: string
  company: string
  status: MhcAttendanceStatus
  reason: string | null
  recordedAt: string
  recordedBy: string | null
  source: string
  /** Buổi tập CLB hay cuộc họp Hội MHC — quyết định nơi sửa điểm danh. */
  kind: 'SESSION' | 'MEETING'
  meetingId?: string
}

export interface AdminMhcSessionAttendance {
  userId: string
  employeeId: string
  name: string
  department: string
  company: string
  status: MhcAttendanceStatus | null
  reason: string | null
  attendanceId: string | null
  recordedAt: string | null
}

export interface AdminMhcSessionAttendanceResponse {
  session: MhcSession
  data: AdminMhcSessionAttendance[]
}

export interface AdminMhcMeeting extends MhcMeeting {
  presentCount: number
  absentCount: number
  excusedCount: number
  totalMembers: number
}

export interface AdminMhcMeetingAttendanceResponse {
  meeting: MhcMeeting
  data: AdminMhcSessionAttendance[]
}

export interface MhcTrainingLogInput {
  trainingDate: string
  durationMinutes: number
  activity: string
  location?: string
  notes?: string
}

export interface MhcMeetingInput {
  title: string
  startsAt: string
  endsAt: string
  location: string
  notes?: string
  status?: MhcSessionStatus
}

export type MhcMeetingUpdateInput = Partial<MhcMeetingInput>

export interface AdminMhcCompanyStat {
  company: string
  active: number
  left: number
  members: number
  absences: number
}

export interface AdminMhcClubStat {
  clubId: string
  clubName: string
  members: number
}

export interface AdminMhcMonthlyStat {
  month: number
  present: number
  absent: number
  excused: number
}

export interface AdminMhcReport {
  year: number
  generatedAt: string
  canViewSensitive: boolean
  summary: {
    activeMembers: number
    leftThisYear: number
    newThisYear: number
    totalMembers: number
    absences: number
    present: number
    absent: number
    excused: number
    attendanceRate: number
    participatingCompanies: number
    participatingClubs: number
  }
  companies: AdminMhcCompanyStat[]
  clubs: AdminMhcClubStat[]
  monthly: AdminMhcMonthlyStat[]
  members: AdminMhcMember[]
}

export interface AdminMhcAuditEntry {
  id: string
  action: string
  entity_type: string
  entity_id: string | null
  detail: string | null
  created_at: string
  actor_name: string | null
}

export interface MhcMemberInput {
  employeeId: string
  joinedAt?: string
  reasonIn?: string
  sport?: string
  notes?: string
  screeningYear?: number
  riskLevel?: MhcRiskLevel
  screeningReason?: string
  clubId?: string
}

export interface MhcMemberUpdateInput {
  status?: MhcMemberStatus
  leftAt?: string
  reasonOut?: string
  sport?: string
  notes?: string
  screeningYear?: number
  riskLevel?: MhcRiskLevel
  screeningReason?: string
  clubId?: string
}

export interface MhcSessionInput {
  clubId: string
  title: string
  startsAt: string
  endsAt: string
  location: string
  topic?: string
  coach?: string
  mhcRequired?: boolean
}

export interface MhcSessionUpdateInput {
  title?: string
  startsAt?: string
  endsAt?: string
  location?: string
  topic?: string
  coach?: string
  mhcRequired?: boolean
  status?: MhcSessionStatus
}

export interface MhcAttendanceInput {
  employeeId: string
  status: MhcAttendanceStatus
  reason?: string
  source?: 'MANUAL' | 'QR'
}

export interface MhcImportResult {
  imported: number
  skipped: number
  errors: Array<{ row: number; employeeId: string; message: string }>
}

export const MHC_STATUS_LABELS: Record<MhcMemberStatus, string> = {
  ACTIVE: 'Hoạt động',
  LEFT: 'Đã ra hội',
  SUSPENDED: 'Tạm dừng',
}

export const MHC_ATTENDANCE_LABELS: Record<MhcAttendanceStatus, string> = {
  PRESENT: 'Có mặt',
  ABSENT: 'Vắng',
  EXCUSED: 'Vắng có phép',
}

export const MHC_RISK_LABELS: Record<string, string> = {
  LOW: 'Thấp',
  MEDIUM: 'Trung bình',
  HIGH: 'Cao',
}

export const MHC_SESSION_STATUS_LABELS: Record<MhcSessionStatus, string> = {
  SCHEDULED: 'Sắp diễn ra',
  COMPLETED: 'Đã kết thúc',
  CANCELLED: 'Đã hủy',
}
