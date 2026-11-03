import { CLUBS } from '@/features/clubs/mock-clubs-data'
import { apiDownload, apiRequest, isApiMode } from '@/lib/api-client'
import type { UserRole } from '@/features/auth/auth-types'
import type {
  AdminMhcAbsence,
  AdminMhcAuditEntry,
  AdminMhcMeeting,
  AdminMhcMeetingAttendanceResponse,
  AdminMhcMember,
  AdminMhcMembersResponse,
  AdminMhcReport,
  AdminMhcSession,
  AdminMhcSessionAttendanceResponse,
  MhcAttendanceInput,
  MhcAttendanceStatus,
  MhcMeetingInput,
  MhcMeetingUpdateInput,
  MhcMemberInput,
  MhcMemberUpdateInput,
  MhcSessionInput,
  MhcSessionUpdateInput,
  MhcTrainingLog,
  MhcImportResult,
} from '@/features/mhc/mhc-types'
import {
  MOCK_EXTRA_CLUBS,
  MOCK_MHC_USERS,
  activeMockAssignment,
  findMockUser,
  findMockUserById,
  latestMockScreening,
  loadMockAssignments,
  loadMockAttendance,
  loadMockAudit,
  loadMockMeetingAttendance,
  loadMockMeetings,
  loadMockMembers,
  loadMockSessions,
  loadMockTrainingLogs,
  saveMockAssignments,
  saveMockAttendance,
  saveMockAudit,
  saveMockMeetingAttendance,
  saveMockMeetings,
  saveMockMembers,
  saveMockScreenings,
  loadMockScreenings,
  saveMockSessions,
} from '@/features/mhc/mhc-mock-data'
import { getMockEligibleClubs } from '@/features/mhc/mhc-service'

const MHC_MANAGER = 'MHC_MANAGER'

export interface MhcMemberFilters {
  q: string
  status: string
  clubId: string
}

export interface MhcSessionFilters {
  from: string
  to: string
  clubId: string
}

export interface MhcAbsenceFilters {
  from: string
  to: string
  status: string
}

export interface MhcMeetingFilters {
  from: string
  to: string
}

export interface MhcTrainingLogFilters {
  from: string
  to: string
  userId?: string
}

function canSensitive(roles: UserRole[] = []) {
  return roles.includes(MHC_MANAGER)
}

function nowIso() {
  return new Date().toISOString()
}

function inRange(value: string, from?: number, to?: number) {
  const timestamp = new Date(value).getTime()
  if (Number.isNaN(timestamp)) return false
  if (from !== undefined && timestamp < from) return false
  if (to !== undefined && timestamp > to) return false
  return true
}

function mockSummary(userId: string) {
  const result = { present: 0, absent: 0, excused: 0 }
  // Gộp buổi tập CLB và họp Hội giống attendanceCounts phía server.
  const records = [
    ...loadMockAttendance(),
    ...loadMockMeetingAttendance().map((record) => ({ ...record, sessionId: record.meetingId })),
  ]
  for (const record of records) {
    if (record.userId !== userId) continue
    if (record.status === 'PRESENT') result.present += 1
    if (record.status === 'ABSENT') result.absent += 1
    if (record.status === 'EXCUSED') result.excused += 1
  }
  const total = result.present + result.absent + result.excused
  return {
    ...result,
    total,
    rate: total ? Math.round((result.present / total) * 1000) / 10 : 0,
  }
}

function mockMemberView(
  member: ReturnType<typeof loadMockMembers>[number],
  sensitive: boolean,
): AdminMhcMember {
  const user = findMockUserById(member.userId)
  const assignment = activeMockAssignment(member.id)
  const screening = latestMockScreening(member.userId)
  return {
    id: member.id,
    userId: member.userId,
    employeeId: user?.employeeId ?? member.userId,
    name: user?.name ?? member.userId,
    email: user?.email ?? '',
    department: user?.department ?? '—',
    company: user?.company ?? 'Mỹ Lan Group',
    jobTitle: user?.jobTitle ?? '—',
    status: member.status,
    joinedAt: member.joinedAt,
    leftAt: member.leftAt,
    reasonIn: sensitive ? member.reasonIn : null,
    reasonOut: sensitive ? member.reasonOut : null,
    sport: member.sport,
    notes: member.notes,
    screeningYear: member.screeningYear,
    sensitiveMasked: !sensitive && Boolean(member.reasonIn),
    screening: screening
      ? {
          id: screening.id,
          year: screening.year,
          riskLevel: sensitive ? screening.riskLevel : null,
          eligible: screening.eligible,
          reason: sensitive ? screening.reason : null,
          screenedAt: screening.screenedAt,
        }
      : null,
    assignment: assignment
      ? {
          id: assignment.id,
          clubId: assignment.clubId,
          clubName: assignment.clubName,
          category: assignment.category,
          startedAt: assignment.startedAt,
          endedAt: assignment.endedAt,
          reason: assignment.reason,
        }
      : null,
    attendance: mockSummary(member.userId),
  }
}

export function getMockMhcMembers(
  filters: MhcMemberFilters,
  roles: UserRole[] = [],
): AdminMhcMembersResponse {
  const sensitive = canSensitive(roles)
  const query = filters.q.trim().toLocaleLowerCase('vi')
  const data = loadMockMembers()
    .map((member) => mockMemberView(member, sensitive))
    .filter((member) => !filters.status || member.status === filters.status)
    .filter(
      (member) =>
        !query ||
        `${member.name} ${member.employeeId} ${member.department} ${member.company}`
          .toLocaleLowerCase('vi')
          .includes(query),
    )
    .filter((member) => !filters.clubId || member.assignment?.clubId === filters.clubId)
  return {
    data,
    meta: {
      canViewSensitive: sensitive,
      total: data.length,
      active: data.filter((member) => member.status === 'ACTIVE').length,
    },
  }
}

function assertSensitiveInput(input: MhcMemberInput | MhcMemberUpdateInput, sensitive: boolean) {
  const hasSensitive =
    ('reasonIn' in input && Boolean(input.reasonIn)) ||
    ('reasonOut' in input && input.reasonOut !== undefined) ||
    Boolean(input.screeningYear) ||
    Boolean(input.riskLevel) ||
    Boolean(input.screeningReason)
  if (hasSensitive && !sensitive)
    throw new Error('Bạn không có quyền nhập dữ liệu sức khỏe nhạy cảm.')
}

function mockAddAssignment(memberId: string, clubId: string, reason?: string) {
  const club = getMockEligibleClubs().find((item) => item.id === clubId)
  if (!club) throw new Error('CLB không hợp lệ hoặc không đủ điều kiện MHC.')
  const assignments = loadMockAssignments().map((assignment) =>
    assignment.memberId === memberId && !assignment.endedAt
      ? { ...assignment, endedAt: nowIso() }
      : assignment,
  )
  assignments.push({
    id: `mhc-assignment-${Date.now()}`,
    memberId,
    clubId: club.id,
    clubName: club.name,
    category: club.category,
    startedAt: nowIso(),
    endedAt: null,
    reason: reason ?? null,
  })
  saveMockAssignments(assignments)
  return assignments[assignments.length - 1]
}

function mockAudit(action: string, entityType: string, entityId: string | null, detail: unknown) {
  const entries = loadMockAudit()
  saveMockAudit(
    [
      {
        id: `audit-${Date.now()}`,
        action,
        entity_type: entityType,
        entity_id: entityId,
        detail: JSON.stringify(detail),
        created_at: nowIso(),
        actor_name: 'Quản trị viên',
      },
      ...entries,
    ].slice(0, 100),
  )
}

export function createMockMhcMember(input: MhcMemberInput, roles: UserRole[] = []): AdminMhcMember {
  const sensitive = canSensitive(roles)
  assertSensitiveInput(input, sensitive)
  const user = findMockUser(input.employeeId)
  if (!user) throw new Error('Không tìm thấy nhân viên.')
  const members = loadMockMembers()
  if (members.some((member) => member.userId === user.id))
    throw new Error('Nhân viên đã là hội viên MHC.')
  const member = {
    id: `mhc-${Date.now()}`,
    userId: user.id,
    status: 'ACTIVE' as const,
    joinedAt: input.joinedAt ?? nowIso(),
    leftAt: null,
    reasonIn: input.reasonIn ?? null,
    reasonOut: null,
    sport: input.sport ?? null,
    notes: input.notes ?? null,
    screeningYear: input.screeningYear ?? null,
  }
  saveMockMembers([...members, member])
  if (input.screeningYear || input.riskLevel || input.screeningReason) {
    const screenings = loadMockScreenings()
    saveMockScreenings([
      ...screenings,
      {
        id: `screening-${Date.now()}`,
        userId: user.id,
        year: input.screeningYear ?? new Date().getFullYear(),
        riskLevel: input.riskLevel ?? 'LOW',
        eligible: true,
        reason: input.screeningReason ?? '',
        screenedAt: nowIso(),
      },
    ])
  }
  if (input.clubId) mockAddAssignment(member.id, input.clubId, 'Thêm từ quản trị')
  mockAudit('MHC_CREATE_MEMBER', 'mhc_member', member.id, {
    employeeId: user.employeeId,
    clubId: input.clubId ?? null,
  })
  return mockMemberView(member, sensitive)
}

export function updateMockMhcMember(
  memberId: string,
  input: MhcMemberUpdateInput,
  roles: UserRole[] = [],
): AdminMhcMember {
  const sensitive = canSensitive(roles)
  assertSensitiveInput(input, sensitive)
  const members = loadMockMembers()
  const member = members.find((item) => item.id === memberId)
  if (!member) throw new Error('Không tìm thấy hội viên.')
  const nextStatus = input.status ?? member.status
  if (input.clubId && nextStatus !== 'ACTIVE')
    throw new Error('Chỉ có thể phân CLB cho hội viên đang hoạt động.')
  const updated = {
    ...member,
    status: nextStatus,
    leftAt:
      nextStatus === 'LEFT'
        ? (input.leftAt ?? nowIso())
        : input.status === 'ACTIVE'
          ? null
          : member.leftAt,
    reasonOut: input.reasonOut ?? member.reasonOut,
    sport: input.sport ?? member.sport,
    notes: input.notes ?? member.notes,
    screeningYear: input.screeningYear ?? member.screeningYear,
  }
  saveMockMembers(members.map((item) => (item.id === memberId ? updated : item)))
  if (nextStatus === 'LEFT') {
    saveMockAssignments(
      loadMockAssignments().map((assignment) =>
        assignment.memberId === memberId && !assignment.endedAt
          ? { ...assignment, endedAt: input.leftAt ?? nowIso() }
          : assignment,
      ),
    )
  }
  if (input.clubId) mockAddAssignment(memberId, input.clubId, 'Cập nhật từ quản trị')
  if (input.screeningYear || input.riskLevel || input.screeningReason) {
    const screenings = loadMockScreenings()
    saveMockScreenings([
      ...screenings,
      {
        id: `screening-${Date.now()}`,
        userId: member.userId,
        year: input.screeningYear ?? new Date().getFullYear(),
        riskLevel: input.riskLevel ?? 'LOW',
        eligible: true,
        reason: input.screeningReason ?? '',
        screenedAt: nowIso(),
      },
    ])
  }
  mockAudit('MHC_UPDATE_MEMBER', 'mhc_member', memberId, {
    status: nextStatus,
    clubId: input.clubId ?? null,
  })
  return mockMemberView(updated, sensitive)
}

function sessionCounts(sessionId: string) {
  const counts = { present: 0, absent: 0, excused: 0 }
  for (const record of loadMockAttendance()) {
    if (record.sessionId !== sessionId) continue
    if (record.status === 'PRESENT') counts.present += 1
    if (record.status === 'ABSENT') counts.absent += 1
    if (record.status === 'EXCUSED') counts.excused += 1
  }
  return counts
}

export function getMockMhcSessions(filters: MhcSessionFilters): AdminMhcSession[] {
  const from = filters.from ? new Date(filters.from).getTime() : undefined
  const to = filters.to ? new Date(filters.to).getTime() : undefined
  return loadMockSessions()
    .filter((session) => !filters.clubId || session.clubId === filters.clubId)
    .filter((session) => inRange(session.startsAt, from, to))
    .sort((left, right) => right.startsAt.localeCompare(left.startsAt))
    .map((session) => ({
      ...session,
      attendanceStatus: null,
      attendanceReason: null,
      counts: sessionCounts(session.id),
    }))
}

const ALL_MOCK_CLUBS = [
  ...CLUBS.map((club) => ({
    id: club.id,
    name: club.name,
    category: club.category,
    description: club.description,
    memberCount: club.memberCount,
    mhcEligible: club.mhcEligible,
  })),
  ...MOCK_EXTRA_CLUBS.map((club) => ({
    ...club,
    memberCount: club.memberCount,
    mhcEligible: true,
  })),
]

export function createMockMhcSession(input: MhcSessionInput): AdminMhcSession {
  const club = ALL_MOCK_CLUBS.find((item) => item.id === input.clubId)
  if (!club) throw new Error('Không tìm thấy CLB.')
  if (new Date(input.endsAt).getTime() <= new Date(input.startsAt).getTime())
    throw new Error('Thời gian kết thúc phải sau thời gian bắt đầu.')
  const session = {
    id: `club-session-${Date.now()}`,
    clubId: club.id,
    clubName: club.name,
    category: club.category,
    title: input.title,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    location: input.location,
    topic: input.topic ?? null,
    coach: input.coach ?? null,
    mhcRequired: Boolean(input.mhcRequired),
    status: 'SCHEDULED' as const,
  }
  saveMockSessions([...loadMockSessions(), session])
  mockAudit('MHC_CREATE_SESSION', 'club_session', session.id, { clubId: club.id })
  return {
    ...session,
    attendanceStatus: null,
    attendanceReason: null,
    counts: sessionCounts(session.id),
  }
}

export function updateMockMhcSession(
  sessionId: string,
  input: MhcSessionUpdateInput,
): AdminMhcSession {
  const sessions = loadMockSessions()
  const session = sessions.find((item) => item.id === sessionId)
  if (!session) throw new Error('Không tìm thấy buổi tập.')
  const updated = {
    ...session,
    ...input,
    topic: input.topic ?? session.topic,
    coach: input.coach ?? session.coach,
  }
  saveMockSessions(sessions.map((item) => (item.id === sessionId ? updated : item)))
  mockAudit('MHC_UPDATE_SESSION', 'club_session', sessionId, { changes: Object.keys(input) })
  return {
    ...updated,
    attendanceStatus: null,
    attendanceReason: null,
    counts: sessionCounts(sessionId),
  }
}

export function getMockMhcSessionAttendance(
  sessionId: string,
  roles: UserRole[] = [],
): AdminMhcSessionAttendanceResponse {
  const sensitive = canSensitive(roles)
  const session = loadMockSessions().find((item) => item.id === sessionId)
  if (!session) throw new Error('Không tìm thấy buổi tập.')
  const assignments = loadMockAssignments().filter(
    (assignment) => !assignment.endedAt && assignment.clubId === session.clubId,
  )
  const members = assignments
    .map((assignment) => loadMockMembers().find((member) => member.id === assignment.memberId))
    .filter((member): member is NonNullable<typeof member> => Boolean(member))
    .filter((member) => member.status === 'ACTIVE')
  const attendance = loadMockAttendance()
  return {
    session: {
      ...session,
      attendanceStatus: null,
      attendanceReason: null,
    },
    data: members.map((member) => {
      const user = findMockUserById(member.userId)
      const record = attendance.find(
        (item) => item.sessionId === sessionId && item.userId === member.userId,
      )
      return {
        userId: member.userId,
        employeeId: user?.employeeId ?? member.userId,
        name: user?.name ?? member.userId,
        department: user?.department ?? '—',
        company: user?.company ?? 'Mỹ Lan Group',
        status: record?.status ?? null,
        reason: sensitive ? (record?.reason ?? null) : null,
        attendanceId: record?.id ?? null,
        recordedAt: record?.recordedAt ?? null,
      }
    }),
  }
}

export function markMockMhcAttendance(sessionId: string, input: MhcAttendanceInput) {
  const session = loadMockSessions().find((item) => item.id === sessionId)
  if (!session) throw new Error('Không tìm thấy buổi tập.')
  const user = findMockUser(input.employeeId)
  if (!user) throw new Error('Không tìm thấy nhân viên.')
  const attendance = loadMockAttendance()
  const existing = attendance.find(
    (record) => record.sessionId === sessionId && record.userId === user.id,
  )
  const nextRecord = {
    id: existing?.id ?? `attendance-${Date.now()}`,
    sessionId,
    userId: user.id,
    status: input.status,
    // Không gửi reason nghĩa là giữ nguyên lý do đã lưu (không xóa khi thiếu quyền/thiếu field).
    reason: input.reason !== undefined ? input.reason : (existing?.reason ?? null),
    recordedAt: nowIso(),
    source: input.source ?? 'MANUAL',
    recordedBy: 'user-hr',
  }
  saveMockAttendance(
    existing
      ? attendance.map((record) => (record.id === existing.id ? nextRecord : record))
      : [...attendance, nextRecord],
  )
  mockAudit('MHC_ATTENDANCE', 'club_session', sessionId, {
    employeeId: user.employeeId,
    status: input.status,
  })
  return nextRecord
}

export function updateMockMhcAttendance(
  attendanceId: string,
  input: { status: MhcAttendanceStatus; reason?: string },
) {
  const attendance = loadMockAttendance()
  const record = attendance.find((item) => item.id === attendanceId)
  if (!record) throw new Error('Không tìm thấy bản ghi điểm danh.')
  const next = {
    ...record,
    status: input.status,
    reason: input.reason !== undefined ? input.reason : record.reason,
    recordedAt: nowIso(),
  }
  saveMockAttendance(attendance.map((item) => (item.id === attendanceId ? next : item)))
  mockAudit('MHC_UPDATE_ATTENDANCE', 'session_attendance', attendanceId, {
    status: input.status,
  })
  return next
}

export function getMockMhcAbsences(
  filters: MhcAbsenceFilters,
  roles: UserRole[] = [],
): AdminMhcAbsence[] {
  const sensitive = canSensitive(roles)
  const from = filters.from ? new Date(filters.from).getTime() : undefined
  const to = filters.to ? new Date(filters.to).getTime() : undefined
  const sessions = loadMockSessions()
  const meetings = loadMockMeetings()
  const users = MOCK_MHC_USERS
  const rows: AdminMhcAbsence[] = [
    ...loadMockAttendance()
      .filter((record) => record.status === 'ABSENT' || record.status === 'EXCUSED')
      .map((record) => {
        const session = sessions.find((item) => item.id === record.sessionId)
        const user = users.find((item) => item.id === record.userId)
        return {
          id: record.id,
          sessionId: record.sessionId,
          sessionTitle: session?.title ?? '',
          clubId: session?.clubId ?? '',
          clubName: session?.clubName ?? '',
          startsAt: session?.startsAt ?? record.recordedAt,
          endsAt: session?.endsAt ?? record.recordedAt,
          employeeId: user?.employeeId ?? '',
          name: user?.name ?? '',
          department: user?.department ?? '',
          company: user?.company ?? 'Mỹ Lan Group',
          status: record.status,
          reason: sensitive ? record.reason : record.reason ? 'Đã ẩn lý do' : null,
          recordedAt: record.recordedAt,
          recordedBy: 'Quản trị viên',
          source: record.source,
          kind: 'SESSION' as const,
        }
      }),
    ...loadMockMeetingAttendance()
      .filter((record) => record.status === 'ABSENT' || record.status === 'EXCUSED')
      .map((record) => {
        const meeting = meetings.find((item) => item.id === record.meetingId)
        const user = users.find((item) => item.id === record.userId)
        return {
          id: record.id,
          sessionId: record.meetingId,
          sessionTitle: meeting?.title ?? '',
          clubId: '',
          clubName: 'Hội MHC',
          startsAt: meeting?.startsAt ?? record.recordedAt,
          endsAt: meeting?.endsAt ?? record.recordedAt,
          employeeId: user?.employeeId ?? '',
          name: user?.name ?? '',
          department: user?.department ?? '',
          company: user?.company ?? 'Mỹ Lan Group',
          status: record.status,
          reason: sensitive ? record.reason : record.reason ? 'Đã ẩn lý do' : null,
          recordedAt: record.recordedAt,
          recordedBy: 'Quản trị viên',
          source: 'MEETING',
          kind: 'MEETING' as const,
          meetingId: record.meetingId,
        }
      }),
  ]
  return rows
    .filter((row) => !filters.status || row.status === filters.status)
    .filter((row) => inRange(row.startsAt, from, to))
    .sort((left, right) => right.startsAt.localeCompare(left.startsAt))
}

export function getMockMhcReport(year: number, roles: UserRole[] = []): AdminMhcReport {
  const sensitive = canSensitive(roles)
  const start = new Date(Date.UTC(year, 0, 1)).getTime()
  const end = new Date(Date.UTC(year + 1, 0, 1)).getTime()
  const members = loadMockMembers()
  const assignments = loadMockAssignments()
  const sessions = loadMockSessions()
  const meetings = loadMockMeetings()
  const sessionIds = new Set(
    sessions
      .filter((session) => inRange(session.startsAt, start, end))
      .map((session) => session.id),
  )
  // Gộp buổi tập CLB và họp Hội giống clinicReport phía server.
  const attendance: Array<{ userId: string; status: MhcAttendanceStatus; startsAt: string }> = [
    ...loadMockAttendance()
      .filter((record) => sessionIds.has(record.sessionId))
      .map((record) => ({
        userId: record.userId,
        status: record.status,
        startsAt:
          sessions.find((session) => session.id === record.sessionId)?.startsAt ??
          record.recordedAt,
      })),
    ...loadMockMeetingAttendance()
      .map((record) => {
        const meeting = meetings.find((item) => item.id === record.meetingId)
        return meeting
          ? { userId: record.userId, status: record.status, startsAt: meeting.startsAt }
          : null
      })
      .filter(
        (record): record is { userId: string; status: MhcAttendanceStatus; startsAt: string } =>
          record !== null && inRange(record.startsAt, start, end),
      ),
  ]
  const active = members.filter((member) => member.status === 'ACTIVE')
  const leftThisYear = members.filter(
    (member) => member.status === 'LEFT' && member.leftAt && inRange(member.leftAt, start, end),
  )
  const newThisYear = members.filter((member) => inRange(member.joinedAt, start, end))
  const absences = attendance.filter(
    (record) => record.status === 'ABSENT' || record.status === 'EXCUSED',
  )
  const companyMap = new Map<
    string,
    { company: string; active: number; left: number; members: number; absences: number }
  >()
  const ensureCompany = (company: string) => {
    const current = companyMap.get(company) ?? {
      company,
      active: 0,
      left: 0,
      members: 0,
      absences: 0,
    }
    companyMap.set(company, current)
    return current
  }
  for (const member of members) {
    const user = findMockUserById(member.userId)
    const company = user?.company ?? 'Mỹ Lan Group'
    const entry = ensureCompany(company)
    entry.members += 1
    if (member.status === 'ACTIVE') entry.active += 1
    if (member.status === 'LEFT' && member.leftAt && inRange(member.leftAt, start, end))
      entry.left += 1
  }
  for (const absence of absences) {
    const member = members.find((item) => item.userId === absence.userId)
    const user = member ? findMockUserById(member.userId) : undefined
    ensureCompany(user?.company ?? 'Mỹ Lan Group').absences += 1
  }
  const clubMap = new Map<string, { clubId: string; clubName: string; members: number }>()
  for (const assignment of assignments.filter((item) => !item.endedAt)) {
    const current = clubMap.get(assignment.clubId) ?? {
      clubId: assignment.clubId,
      clubName: assignment.clubName,
      members: 0,
    }
    current.members += 1
    clubMap.set(assignment.clubId, current)
  }
  const monthly = Array.from({ length: 12 }, (_value, index) => ({
    month: index + 1,
    present: 0,
    absent: 0,
    excused: 0,
  }))
  for (const record of attendance) {
    const month = new Date(record.startsAt).getUTCMonth()
    const bucket = monthly[month]
    if (!bucket) continue
    if (record.status === 'PRESENT') bucket.present += 1
    if (record.status === 'ABSENT') bucket.absent += 1
    if (record.status === 'EXCUSED') bucket.excused += 1
  }
  const present = attendance.filter((record) => record.status === 'PRESENT').length
  const absent = attendance.filter((record) => record.status === 'ABSENT').length
  const excused = attendance.filter((record) => record.status === 'EXCUSED').length
  const totalAttendance = present + absent + excused
  return {
    year,
    generatedAt: nowIso(),
    canViewSensitive: sensitive,
    summary: {
      activeMembers: active.length,
      leftThisYear: leftThisYear.length,
      newThisYear: newThisYear.length,
      totalMembers: members.length,
      absences: absences.length,
      present,
      absent,
      excused,
      attendanceRate: totalAttendance ? Math.round((present / totalAttendance) * 1000) / 10 : 0,
      participatingCompanies: companyMap.size,
      participatingClubs: clubMap.size,
    },
    companies: [...companyMap.values()].sort((left, right) => right.active - left.active),
    clubs: [...clubMap.values()].sort((left, right) => right.members - left.members),
    monthly,
    members: members.map((member) => mockMemberView(member, sensitive)),
  }
}

export function getMockMhcAudit(): AdminMhcAuditEntry[] {
  return loadMockAudit()
}

function triggerDownload(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

function csvCell(value: string | number | null | undefined) {
  const text = String(value ?? '')
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

function reportCsv(report: AdminMhcReport, sensitive: boolean) {
  const header = [
    'Mã nhân viên',
    'Họ tên',
    'Phòng ban',
    'Công ty',
    'Trạng thái',
    'Ngày gia nhập',
    'Ngày ra hội',
    'Môn thể thao',
    'CLB rèn luyện',
    'Đã tham gia',
    'Vắng',
    'Có phép',
    ...(sensitive ? ['Lý do gia nhập', 'Năm sàng lọc', 'Mức rủi ro', 'Lý do sàng lọc'] : []),
  ]
  const rows = report.members.map((member) => [
    member.employeeId,
    member.name,
    member.department,
    member.company,
    member.status,
    member.joinedAt,
    member.leftAt ?? '',
    member.sport ?? '',
    member.assignment?.clubName ?? '',
    member.attendance.present,
    member.attendance.absent,
    member.attendance.excused,
    ...(sensitive
      ? [
          member.reasonIn ?? '',
          member.screening?.year ?? '',
          member.screening?.riskLevel ?? '',
          member.screening?.reason ?? '',
        ]
      : []),
  ])
  return `\uFEFF${[header, ...rows].map((row) => row.map(csvCell).join(',')).join('\n')}\n`
}

export async function getMhcMembers(
  filters: MhcMemberFilters,
  roles: UserRole[] = [],
): Promise<AdminMhcMembersResponse> {
  if (!isApiMode()) return getMockMhcMembers(filters, roles)
  const params = new URLSearchParams()
  if (filters.q.trim()) params.set('q', filters.q.trim())
  if (filters.status) params.set('status', filters.status)
  if (filters.clubId) params.set('clubId', filters.clubId)
  const suffix = params.toString() ? `?${params.toString()}` : ''
  return apiRequest<AdminMhcMembersResponse>(`/admin/mhc/members${suffix}`)
}

export async function createMhcMember(
  input: MhcMemberInput,
  roles: UserRole[] = [],
): Promise<AdminMhcMember> {
  if (!isApiMode()) return createMockMhcMember(input, roles)
  const response = await apiRequest<{ data: AdminMhcMember }>('/admin/mhc/members', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return response.data
}

export async function updateMhcMember(
  memberId: string,
  input: MhcMemberUpdateInput,
  roles: UserRole[] = [],
): Promise<AdminMhcMember> {
  if (!isApiMode()) return updateMockMhcMember(memberId, input, roles)
  const response = await apiRequest<{ data: AdminMhcMember }>(`/admin/mhc/members/${memberId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
  return response.data
}

export async function getMhcSessions(filters: MhcSessionFilters): Promise<AdminMhcSession[]> {
  if (!isApiMode()) return getMockMhcSessions(filters)
  const params = new URLSearchParams()
  if (filters.from) params.set('from', filters.from)
  if (filters.to) params.set('to', filters.to)
  if (filters.clubId) params.set('clubId', filters.clubId)
  const suffix = params.toString() ? `?${params.toString()}` : ''
  const response = await apiRequest<{ data: AdminMhcSession[] }>(`/admin/mhc/sessions${suffix}`)
  return response.data
}

export async function createMhcSession(input: MhcSessionInput): Promise<AdminMhcSession> {
  if (!isApiMode()) return createMockMhcSession(input)
  const response = await apiRequest<{ data: AdminMhcSession }>('/admin/mhc/sessions', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return response.data
}

export async function updateMhcSession(
  sessionId: string,
  input: MhcSessionUpdateInput,
): Promise<AdminMhcSession> {
  if (!isApiMode()) return updateMockMhcSession(sessionId, input)
  const response = await apiRequest<{ data: AdminMhcSession }>(`/admin/mhc/sessions/${sessionId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
  return response.data
}

export async function getMhcSessionAttendance(
  sessionId: string,
  roles: UserRole[] = [],
): Promise<AdminMhcSessionAttendanceResponse> {
  if (!isApiMode()) return getMockMhcSessionAttendance(sessionId, roles)
  const response = await apiRequest<{ data: AdminMhcSessionAttendanceResponse }>(
    `/admin/mhc/sessions/${sessionId}/attendance`,
  )
  return response.data
}

export async function markMhcAttendance(
  sessionId: string,
  input: MhcAttendanceInput,
): Promise<void> {
  if (!isApiMode()) {
    markMockMhcAttendance(sessionId, input)
    return
  }
  await apiRequest(`/admin/mhc/sessions/${sessionId}/attendance`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function updateMhcAttendance(
  attendanceId: string,
  input: { status: MhcAttendanceStatus; reason?: string },
): Promise<void> {
  if (!isApiMode()) {
    updateMockMhcAttendance(attendanceId, input)
    return
  }
  await apiRequest(`/admin/mhc/attendance/${attendanceId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
}

export async function getMhcAbsences(
  filters: MhcAbsenceFilters,
  roles: UserRole[] = [],
): Promise<AdminMhcAbsence[]> {
  if (!isApiMode()) return getMockMhcAbsences(filters, roles)
  const params = new URLSearchParams()
  if (filters.from) params.set('from', filters.from)
  if (filters.to) params.set('to', filters.to)
  if (filters.status) params.set('status', filters.status)
  const suffix = params.toString() ? `?${params.toString()}` : ''
  const response = await apiRequest<{ data: AdminMhcAbsence[] }>(`/admin/mhc/absences${suffix}`)
  return response.data
}

export async function getMhcReport(year: number, roles: UserRole[] = []): Promise<AdminMhcReport> {
  if (!isApiMode()) return getMockMhcReport(year, roles)
  const response = await apiRequest<{ data: AdminMhcReport }>(`/admin/mhc/reports?year=${year}`)
  return response.data
}

export async function downloadMhcReportCsv(year: number, roles: UserRole[] = []): Promise<void> {
  if (isApiMode()) {
    const blob = await apiDownload(`/admin/mhc/export?year=${year}`)
    triggerDownload(blob, 'mhc-report.csv')
    return
  }
  const sensitive = canSensitive(roles)
  const report = getMockMhcReport(year, roles)
  mockAudit('MHC_EXPORT', 'mhc_report', null, { year, sensitive })
  triggerDownload(
    new Blob([reportCsv(report, sensitive)], { type: 'text/csv;charset=utf-8' }),
    'mhc-report.csv',
  )
}

export async function importMhcRows(
  rows: MhcMemberInput[],
  roles: UserRole[] = [],
): Promise<MhcImportResult> {
  if (!isApiMode()) {
    if (!canSensitive(roles)) throw new Error('Chỉ quản lý MHC được import dữ liệu sức khỏe.')
    let imported = 0
    let skipped = 0
    const errors: MhcImportResult['errors'] = []
    for (const [index, row] of rows.entries()) {
      try {
        const user = findMockUser(row.employeeId)
        if (!user) {
          errors.push({
            row: index + 1,
            employeeId: row.employeeId,
            message: 'Không tìm thấy nhân viên.',
          })
          continue
        }
        if (loadMockMembers().some((member) => member.userId === user.id)) {
          skipped += 1
          continue
        }
        createMockMhcMember(row, roles)
        imported += 1
      } catch (error) {
        errors.push({
          row: index + 1,
          employeeId: row.employeeId,
          message: error instanceof Error ? error.message : 'Dữ liệu không hợp lệ.',
        })
      }
    }
    return { imported, skipped, errors }
  }
  const response = await apiRequest<{ data: MhcImportResult }>('/admin/mhc/import', {
    method: 'POST',
    body: JSON.stringify({ rows }),
  })
  return response.data
}

export async function getMhcAudit(roles: UserRole[] = []): Promise<AdminMhcAuditEntry[]> {
  if (!isApiMode()) return getMockMhcAudit()
  if (!canSensitive(roles) && !roles.includes('ADMIN')) return []
  const response = await apiRequest<{ data: AdminMhcAuditEntry[] }>('/admin/mhc/audit')
  return response.data
}

function mockMeetingView(meeting: ReturnType<typeof loadMockMeetings>[number]): AdminMhcMeeting {
  const attendance = loadMockMeetingAttendance().filter((record) => record.meetingId === meeting.id)
  return {
    id: meeting.id,
    title: meeting.title,
    startsAt: meeting.startsAt,
    endsAt: meeting.endsAt,
    location: meeting.location,
    notes: meeting.notes,
    status: meeting.status,
    attendanceStatus: null,
    attendanceReason: null,
    presentCount: attendance.filter((record) => record.status === 'PRESENT').length,
    absentCount: attendance.filter((record) => record.status === 'ABSENT').length,
    excusedCount: attendance.filter((record) => record.status === 'EXCUSED').length,
    totalMembers: loadMockMembers().filter((member) => member.status === 'ACTIVE').length,
  }
}

export function getMockAdminMhcMeetings(filters: MhcMeetingFilters): AdminMhcMeeting[] {
  const from = filters.from ? new Date(filters.from).getTime() : undefined
  const to = filters.to ? new Date(filters.to).getTime() : undefined
  return loadMockMeetings()
    .filter((meeting) => inRange(meeting.startsAt, from, to))
    .sort((left, right) => right.startsAt.localeCompare(left.startsAt))
    .map(mockMeetingView)
}

export function createMockAdminMhcMeeting(input: MhcMeetingInput): AdminMhcMeeting {
  const meeting = {
    id: `meeting-${Date.now()}`,
    title: input.title,
    startsAt: input.startsAt,
    endsAt: input.endsAt,
    location: input.location,
    notes: input.notes ?? null,
    status: input.status ?? ('SCHEDULED' as const),
  }
  saveMockMeetings([...loadMockMeetings(), meeting])
  mockAudit('MHC_MEETING_CREATE', 'mhc_meeting', meeting.id, { title: meeting.title })
  return mockMeetingView(meeting)
}

export function updateMockAdminMhcMeeting(
  meetingId: string,
  input: MhcMeetingUpdateInput,
): AdminMhcMeeting {
  const meetings = loadMockMeetings()
  const existing = meetings.find((meeting) => meeting.id === meetingId)
  if (!existing) throw new Error('Không tìm thấy buổi họp.')
  const updated = {
    ...existing,
    ...input,
    notes: input.notes ?? existing.notes,
    status: input.status ?? existing.status,
  }
  saveMockMeetings(meetings.map((meeting) => (meeting.id === meetingId ? updated : meeting)))
  mockAudit('MHC_MEETING_UPDATE', 'mhc_meeting', meetingId, { fields: Object.keys(input) })
  return mockMeetingView(updated)
}

export function deleteMockAdminMhcMeeting(meetingId: string): void {
  saveMockMeetings(loadMockMeetings().filter((meeting) => meeting.id !== meetingId))
  saveMockMeetingAttendance(
    loadMockMeetingAttendance().filter((record) => record.meetingId !== meetingId),
  )
  mockAudit('MHC_MEETING_DELETE', 'mhc_meeting', meetingId, {})
}

export function getMockMhcMeetingAttendance(
  meetingId: string,
  roles: UserRole[] = [],
): AdminMhcMeetingAttendanceResponse {
  const sensitive = canSensitive(roles)
  const meeting = loadMockMeetings().find((item) => item.id === meetingId)
  if (!meeting) throw new Error('Không tìm thấy buổi họp.')
  const attendance = loadMockMeetingAttendance()
  return {
    meeting: {
      ...meeting,
      attendanceStatus: null,
      attendanceReason: null,
    },
    data: loadMockMembers()
      .filter((member) => member.status === 'ACTIVE')
      .map((member) => {
        const user = findMockUserById(member.userId)
        const record = attendance.find(
          (item) => item.meetingId === meetingId && item.userId === member.userId,
        )
        return {
          userId: member.userId,
          employeeId: user?.employeeId ?? '',
          name: user?.name ?? '',
          department: user?.department ?? '',
          company: user?.company ?? '',
          status: record?.status ?? null,
          reason: sensitive ? (record?.reason ?? null) : null,
          attendanceId: record?.id ?? null,
          recordedAt: record?.recordedAt ?? null,
        }
      }),
  }
}

export function markMockMhcMeetingAttendance(meetingId: string, input: MhcAttendanceInput): void {
  const meeting = loadMockMeetings().find((item) => item.id === meetingId)
  if (!meeting) throw new Error('Không tìm thấy buổi họp.')
  const user = findMockUser(input.employeeId)
  if (!user) throw new Error('Không tìm thấy nhân viên.')
  const attendance = loadMockMeetingAttendance()
  const existing = attendance.find(
    (record) => record.meetingId === meetingId && record.userId === user.id,
  )
  const next = {
    id: existing?.id ?? `meeting-attendance-${Date.now()}`,
    meetingId,
    userId: user.id,
    status: input.status,
    reason: input.reason !== undefined ? input.reason : (existing?.reason ?? null),
    recordedAt: nowIso(),
    recordedBy: null,
  }
  saveMockMeetingAttendance(
    existing
      ? attendance.map((record) => (record.id === existing.id ? next : record))
      : [...attendance, next],
  )
  mockAudit('MHC_MEETING_ATTENDANCE', 'mhc_meeting', meetingId, {
    employeeId: input.employeeId,
    status: input.status,
  })
}

function mockTrainingLogView(log: ReturnType<typeof loadMockTrainingLogs>[number]): MhcTrainingLog {
  const user = findMockUserById(log.userId)
  return {
    id: log.id,
    userId: log.userId,
    employeeId: user?.employeeId ?? '',
    fullName: user?.name ?? '',
    department: user?.department ?? '',
    company: user?.company ?? '',
    trainingDate: log.trainingDate.slice(0, 10),
    durationMinutes: log.durationMinutes,
    activity: log.activity,
    location: log.location,
    notes: log.notes,
    source: log.source,
    createdAt: log.createdAt,
  }
}

export function getMockAdminMhcTrainingLogs(filters: MhcTrainingLogFilters): MhcTrainingLog[] {
  const from = filters.from ? new Date(filters.from).getTime() : undefined
  const to = filters.to ? new Date(filters.to).getTime() : undefined
  return loadMockTrainingLogs()
    .filter((log) => !filters.userId || log.userId === filters.userId)
    .filter((log) =>
      inRange(new Date(`${log.trainingDate.slice(0, 10)}T00:00:00+07:00`).toISOString(), from, to),
    )
    .sort((left, right) => right.trainingDate.localeCompare(left.trainingDate))
    .map(mockTrainingLogView)
}

export async function getAdminMhcMeetings(filters: MhcMeetingFilters): Promise<AdminMhcMeeting[]> {
  if (!isApiMode()) return getMockAdminMhcMeetings(filters)
  const params = new URLSearchParams()
  if (filters.from) params.set('from', filters.from)
  if (filters.to) params.set('to', filters.to)
  const suffix = params.toString() ? `?${params.toString()}` : ''
  const response = await apiRequest<{ data: AdminMhcMeeting[] }>(`/admin/mhc/meetings${suffix}`)
  return response.data
}

export async function createMhcMeeting(input: MhcMeetingInput): Promise<AdminMhcMeeting> {
  if (!isApiMode()) return createMockAdminMhcMeeting(input)
  const response = await apiRequest<{ data: AdminMhcMeeting }>('/admin/mhc/meetings', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return response.data
}

export async function updateMhcMeeting(
  meetingId: string,
  input: MhcMeetingUpdateInput,
): Promise<AdminMhcMeeting> {
  if (!isApiMode()) return updateMockAdminMhcMeeting(meetingId, input)
  const response = await apiRequest<{ data: AdminMhcMeeting }>(`/admin/mhc/meetings/${meetingId}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
  return response.data
}

export async function deleteMhcMeeting(meetingId: string): Promise<void> {
  if (!isApiMode()) {
    deleteMockAdminMhcMeeting(meetingId)
    return
  }
  await apiRequest(`/admin/mhc/meetings/${meetingId}`, { method: 'DELETE' })
}

export async function getMhcMeetingAttendance(
  meetingId: string,
  roles: UserRole[] = [],
): Promise<AdminMhcMeetingAttendanceResponse> {
  if (!isApiMode()) return getMockMhcMeetingAttendance(meetingId, roles)
  const response = await apiRequest<{ data: AdminMhcMeetingAttendanceResponse }>(
    `/admin/mhc/meetings/${meetingId}/attendance`,
  )
  return response.data
}

export async function markMhcMeetingAttendance(
  meetingId: string,
  input: MhcAttendanceInput,
): Promise<void> {
  if (!isApiMode()) {
    markMockMhcMeetingAttendance(meetingId, input)
    return
  }
  await apiRequest(`/admin/mhc/meetings/${meetingId}/attendance`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
}

export async function getAdminMhcTrainingLogs(
  filters: MhcTrainingLogFilters,
): Promise<MhcTrainingLog[]> {
  if (!isApiMode()) return getMockAdminMhcTrainingLogs(filters)
  const params = new URLSearchParams()
  if (filters.from) params.set('from', filters.from)
  if (filters.to) params.set('to', filters.to)
  if (filters.userId) params.set('userId', filters.userId)
  const suffix = params.toString() ? `?${params.toString()}` : ''
  const response = await apiRequest<{ data: MhcTrainingLog[] }>(`/admin/mhc/training-logs${suffix}`)
  return response.data
}

export interface MhcMlgSyncResult {
  fetched: number
  createdUsers: number
  updatedUsers: number
  createdMembers: number
  updatedMembers: number
  notInMlg: string[]
}

export async function syncMhcMembersFromMlg(): Promise<MhcMlgSyncResult> {
  if (!isApiMode()) throw new Error('Đồng bộ MLG chỉ khả dụng khi ứng dụng kết nối API thật.')
  const response = await apiRequest<{ data: MhcMlgSyncResult }>('/admin/mhc/sync-mlg', {
    method: 'POST',
  })
  return response.data
}
