import type {
  AdminMhcAuditEntry,
  MhcAttendanceStatus,
  MhcMemberStatus,
  MhcRiskLevel,
  MhcSessionStatus,
} from './mhc-types'

export interface MockMhcUser {
  id: string
  employeeId: string
  name: string
  email: string
  department: string
  company: string
  jobTitle: string
}

export const MOCK_MHC_USERS: MockMhcUser[] = [
  {
    id: 'user-employee',
    employeeId: 'ML-2022-084',
    name: 'Nguyễn Minh Anh',
    email: 'minhanh@mylan.vn',
    department: 'Ban Chuyển đổi số & Truyền thông nội bộ',
    company: 'Mỹ Lan Group',
    jobTitle: 'Product Designer',
  },
  {
    id: 'user-hr',
    employeeId: 'ML-HR-001',
    name: 'Trần Thu Hà',
    email: 'thuha@mylan.vn',
    department: 'Ban Văn hóa Doanh nghiệp',
    company: 'Mỹ Lan Group',
    jobTitle: 'HR Culture Manager',
  },
  {
    id: 'user-mhc-1',
    employeeId: 'MLG00033',
    name: 'Hàn Thanh Nhân',
    email: 'thanhnhan@mylan.vn',
    department: 'MDS - Sale',
    company: 'Mỹ Lan Group',
    jobTitle: 'Nhân viên Kinh doanh',
  },
  {
    id: 'user-mhc-2',
    employeeId: 'MLG00060',
    name: 'Lý Hùng',
    email: 'lyhung@mylan.vn',
    department: 'IT',
    company: 'Mỹ Lan Group',
    jobTitle: 'Chuyên viên IT',
  },
  {
    id: 'user-mhc-3',
    employeeId: 'MLG00532',
    name: 'Lê Minh Trung',
    email: 'minhtrung@mylan.vn',
    department: 'IT',
    company: 'Mỹ Lan Group',
    jobTitle: 'Nhân viên IT',
  },
  {
    id: 'user-mhc-4',
    employeeId: 'MLG00179',
    name: 'Phan Thanh Vân',
    email: 'thanhvan@mylan.vn',
    department: 'IT',
    company: 'Mỹ Lan Group',
    jobTitle: 'Trưởng nhóm IT',
  },
  {
    id: 'user-mock-bao',
    employeeId: 'ML-2020-042',
    name: 'Trần Quốc Bảo',
    email: 'quocbao@mylan.vn',
    department: 'Khối Công nghệ số & IoT',
    company: 'Mỹ Lan Group',
    jobTitle: 'Kỹ sư Hệ thống',
  },
  {
    id: 'user-mock-chi',
    employeeId: 'ML-2019-118',
    name: 'Lan Chi',
    email: 'lanchi@mylan.vn',
    department: 'Ban Văn hóa Doanh nghiệp',
    company: 'Mỹ Lan Group',
    jobTitle: 'Chuyên viên Truyền thông nội bộ',
  },
]

export interface MockMhcMember {
  id: string
  userId: string
  status: MhcMemberStatus
  joinedAt: string
  leftAt: string | null
  reasonIn: string | null
  reasonOut: string | null
  sport: string | null
  notes: string | null
  screeningYear: number | null
}

export interface MockMhcAssignment {
  id: string
  memberId: string
  clubId: string
  clubName: string
  category: string
  startedAt: string
  endedAt: string | null
  reason: string | null
}

export interface MockMhcScreening {
  id: string
  userId: string
  year: number
  riskLevel: MhcRiskLevel
  eligible: boolean
  reason: string
  screenedAt: string
}

export interface MockMhcSession {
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
}

export interface MockMhcAttendance {
  id: string
  sessionId: string
  userId: string
  status: MhcAttendanceStatus
  reason: string | null
  recordedAt: string
  source: string
  recordedBy: string | null
}

export interface MockMhcMeeting {
  id: string
  title: string
  startsAt: string
  endsAt: string
  location: string
  notes: string | null
  status: MhcSessionStatus
}

export interface MockMhcMeetingAttendance {
  id: string
  meetingId: string
  userId: string
  status: MhcAttendanceStatus
  reason: string | null
  recordedAt: string
  recordedBy: string | null
}

export interface MockMhcTrainingLog {
  id: string
  userId: string
  trainingDate: string
  durationMinutes: number
  activity: string
  location: string | null
  notes: string | null
  source: string
  createdAt: string
}

const MEMBERS_KEY = 'mylan-connect:mhc-members:v1'
const ASSIGNMENTS_KEY = 'mylan-connect:mhc-assignments:v1'
const SCREENINGS_KEY = 'mylan-connect:mhc-screenings:v1'
const SESSIONS_KEY = 'mylan-connect:mhc-sessions:v1'
const ATTENDANCE_KEY = 'mylan-connect:mhc-attendance:v1'
const MEETINGS_KEY = 'mylan-connect:mhc-meetings:v1'
const MEETING_ATTENDANCE_KEY = 'mylan-connect:mhc-meeting-attendance:v1'
const TRAINING_LOGS_KEY = 'mylan-connect:mhc-training-logs:v1'
const AUDIT_KEY = 'mylan-connect:mhc-audit:v1'
const ELIGIBILITY_KEY = 'mylan-connect:mhc-club-eligibility:v1'

const DEFAULT_MEMBERS: MockMhcMember[] = [
  {
    id: 'mhc-1',
    userId: 'user-mhc-1',
    status: 'ACTIVE',
    joinedAt: '2026-05-25T08:00:00+07:00',
    leftAt: null,
    reasonIn: 'Viêm gan',
    reasonOut: null,
    sport: 'Đá bóng',
    notes: '22',
    screeningYear: 2026,
  },
  {
    id: 'mhc-2',
    userId: 'user-mhc-2',
    status: 'ACTIVE',
    joinedAt: '2014-05-21T08:00:00+07:00',
    leftAt: null,
    reasonIn: 'Mỡ máu',
    reasonOut: null,
    sport: 'Tennis',
    notes: null,
    screeningYear: 2026,
  },
  {
    id: 'mhc-3',
    userId: 'user-mhc-3',
    status: 'LEFT',
    joinedAt: '2020-10-09T08:00:00+07:00',
    leftAt: '2026-10-21T08:00:00+07:00',
    reasonIn: 'Mỡ máu',
    reasonOut: 'Chuyển công tác',
    sport: 'Đá cầu',
    notes: 'ok',
    screeningYear: 2026,
  },
  {
    id: 'mhc-4',
    userId: 'user-mhc-4',
    status: 'ACTIVE',
    joinedAt: '2016-10-17T08:00:00+07:00',
    leftAt: null,
    reasonIn: 'Mỡ máu',
    reasonOut: null,
    sport: 'Chạy bộ',
    notes: 'ok',
    screeningYear: 2026,
  },
  {
    id: 'mhc-employee',
    userId: 'user-employee',
    status: 'ACTIVE',
    joinedAt: '2026-10-01T08:00:00+07:00',
    leftAt: null,
    reasonIn: 'Mỡ máu nhẹ',
    reasonOut: null,
    sport: 'Cầu lông',
    notes: 'Cần duy trì 3 buổi/tuần',
    screeningYear: 2026,
  },
]

const DEFAULT_ASSIGNMENTS: MockMhcAssignment[] = [
  {
    id: 'assignment-1',
    memberId: 'mhc-1',
    clubId: 'cau-long-chien-binh',
    clubName: 'CLB Cầu lông Chiến Binh',
    category: 'SPORT',
    startedAt: '2026-05-25T08:00:00+07:00',
    endedAt: null,
    reason: null,
  },
  {
    id: 'assignment-2',
    memberId: 'mhc-2',
    clubId: 'cau-long-chien-binh',
    clubName: 'CLB Cầu lông Chiến Binh',
    category: 'SPORT',
    startedAt: '2014-05-21T08:00:00+07:00',
    endedAt: null,
    reason: null,
  },
  {
    id: 'assignment-3',
    memberId: 'mhc-3',
    clubId: 'bong-da',
    clubName: 'CLB Bóng đá Mỹ Lan',
    category: 'SPORT',
    startedAt: '2020-10-09T08:00:00+07:00',
    endedAt: '2026-10-21T08:00:00+07:00',
    reason: 'Chuyển công tác',
  },
  {
    id: 'assignment-4',
    memberId: 'mhc-4',
    clubId: 'cau-long-chien-binh',
    clubName: 'CLB Cầu lông Chiến Binh',
    category: 'SPORT',
    startedAt: '2016-10-17T08:00:00+07:00',
    endedAt: null,
    reason: null,
  },
  {
    id: 'assignment-employee',
    memberId: 'mhc-employee',
    clubId: 'cau-long-chien-binh',
    clubName: 'CLB Cầu lông Chiến Binh',
    category: 'SPORT',
    startedAt: '2026-10-01T08:00:00+07:00',
    endedAt: null,
    reason: null,
  },
]

const DEFAULT_SCREENINGS: MockMhcScreening[] = [
  {
    id: 'screening-1',
    userId: 'user-mhc-1',
    year: 2026,
    riskLevel: 'HIGH',
    eligible: true,
    reason: 'Viêm gan',
    screenedAt: '2026-05-20T08:00:00+07:00',
  },
  {
    id: 'screening-2',
    userId: 'user-mhc-2',
    year: 2026,
    riskLevel: 'MEDIUM',
    eligible: true,
    reason: 'Mỡ máu',
    screenedAt: '2026-05-20T08:00:00+07:00',
  },
  {
    id: 'screening-3',
    userId: 'user-mhc-3',
    year: 2026,
    riskLevel: 'MEDIUM',
    eligible: true,
    reason: 'Mỡ máu',
    screenedAt: '2026-05-20T08:00:00+07:00',
  },
  {
    id: 'screening-4',
    userId: 'user-mhc-4',
    year: 2026,
    riskLevel: 'MEDIUM',
    eligible: true,
    reason: 'Mỡ máu',
    screenedAt: '2026-05-20T08:00:00+07:00',
  },
  {
    id: 'screening-employee',
    userId: 'user-employee',
    year: 2026,
    riskLevel: 'LOW',
    eligible: true,
    reason: 'Mỡ máu nhẹ',
    screenedAt: '2026-10-01T08:00:00+07:00',
  },
]

const CAU_LONG = {
  clubId: 'cau-long-chien-binh',
  clubName: 'CLB Cầu lông Chiến Binh',
  category: 'SPORT',
}

const DEFAULT_SESSIONS: MockMhcSession[] = [
  {
    id: 'session-cau-long-1006',
    ...CAU_LONG,
    title: 'Sinh hoạt CLB Cầu lông Chiến Binh',
    startsAt: '2026-10-06T17:45:00+07:00',
    endsAt: '2026-10-06T19:15:00+07:00',
    location: 'Nhà thi đấu đa năng Mỹ Lan',
    topic: 'Kỹ thuật cầu lông cơ bản',
    coach: 'Đỗ Hoàng Minh',
    mhcRequired: true,
    status: 'COMPLETED',
  },
  {
    id: 'session-cau-long-1022',
    ...CAU_LONG,
    title: 'Sinh hoạt CLB Cầu lông Chiến Binh',
    startsAt: '2026-10-22T17:45:00+07:00',
    endsAt: '2026-10-22T19:15:00+07:00',
    location: 'Nhà thi đấu đa năng Mỹ Lan',
    topic: 'Chiến thuật đánh đôi',
    coach: 'Đỗ Hoàng Minh',
    mhcRequired: true,
    status: 'COMPLETED',
  },
  {
    id: 'session-cau-long-1029',
    ...CAU_LONG,
    title: 'Rèn luyện sức khỏe · CLB Cầu lông Chiến Binh',
    startsAt: '2026-10-29T17:45:00+07:00',
    endsAt: '2026-10-29T19:15:00+07:00',
    location: 'Nhà thi đấu đa năng Mỹ Lan',
    topic: 'Thể lực và phản xạ',
    coach: 'Đỗ Hoàng Minh',
    mhcRequired: true,
    status: 'SCHEDULED',
  },
  {
    id: 'session-cau-long-1105',
    ...CAU_LONG,
    title: 'Rèn luyện sức khỏe · CLB Cầu lông Chiến Binh',
    startsAt: '2026-11-05T17:45:00+07:00',
    endsAt: '2026-11-05T19:15:00+07:00',
    location: 'Nhà thi đấu đa năng Mỹ Lan',
    topic: 'Thi đấu nội bộ',
    coach: 'Đỗ Hoàng Minh',
    mhcRequired: true,
    status: 'SCHEDULED',
  },
  {
    id: 'session-eco-run-1025',
    clubId: 'eco-run',
    clubName: 'Mỹ Lan Eco Run Club',
    category: 'SPORT',
    title: 'Chạy bộ sức khỏe · Eco Run Club',
    startsAt: '2026-10-25T06:00:00+07:00',
    endsAt: '2026-10-25T07:15:00+07:00',
    location: 'Cổng KCN Long Đức',
    topic: 'Chạy 5 km',
    coach: 'Phạm Quốc An',
    mhcRequired: true,
    status: 'SCHEDULED',
  },
  {
    id: 'session-eco-run-1101',
    clubId: 'eco-run',
    clubName: 'Mỹ Lan Eco Run Club',
    category: 'SPORT',
    title: 'Chạy bộ sức khỏe · Eco Run Club',
    startsAt: '2026-11-01T06:00:00+07:00',
    endsAt: '2026-11-01T07:30:00+07:00',
    location: 'Cổng KCN Long Đức',
    topic: 'Chạy 10 km',
    coach: 'Phạm Quốc An',
    mhcRequired: true,
    status: 'SCHEDULED',
  },
  {
    id: 'session-bong-da-1027',
    clubId: 'bong-da',
    clubName: 'CLB Bóng đá Mỹ Lan',
    category: 'SPORT',
    title: 'Rèn luyện sức khỏe · CLB Bóng đá Mỹ Lan',
    startsAt: '2026-10-27T17:30:00+07:00',
    endsAt: '2026-10-27T19:00:00+07:00',
    location: 'Sân bóng KCN Long Đức',
    topic: 'Chiến thuật 5-3-2',
    coach: 'Nguyễn Văn Hùng',
    mhcRequired: true,
    status: 'SCHEDULED',
  },
  {
    id: 'session-sach-tra-1030',
    clubId: 'sach-tra',
    clubName: 'CLB Sách & Trà Mỹ Lan',
    category: 'LEARNING',
    title: 'Sinh hoạt CLB Sách & Trà Mỹ Lan',
    startsAt: '2026-10-30T18:30:00+07:00',
    endsAt: '2026-10-30T20:00:00+07:00',
    location: 'Tầng Thư viện, Tòa Innovation',
    topic: 'Sách & Trà tháng 10',
    coach: 'Nguyên Nguyễn',
    mhcRequired: false,
    status: 'SCHEDULED',
  },
]

const DEFAULT_ATTENDANCE: MockMhcAttendance[] = [
  {
    id: 'attendance-1',
    sessionId: 'session-cau-long-1006',
    userId: 'user-mhc-1',
    status: 'PRESENT',
    reason: null,
    recordedAt: '2026-10-06T18:05:00+07:00',
    source: 'QR',
    recordedBy: 'user-hr',
  },
  {
    id: 'attendance-2',
    sessionId: 'session-cau-long-1006',
    userId: 'user-mhc-2',
    status: 'ABSENT',
    reason: 'Bận công tác',
    recordedAt: '2026-10-06T19:30:00+07:00',
    source: 'MANUAL',
    recordedBy: 'user-hr',
  },
  {
    id: 'attendance-3',
    sessionId: 'session-cau-long-1006',
    userId: 'user-mhc-4',
    status: 'EXCUSED',
    reason: 'Khám bệnh',
    recordedAt: '2026-10-06T10:00:00+07:00',
    source: 'SELF',
    recordedBy: 'user-hr',
  },
  {
    id: 'attendance-4',
    sessionId: 'session-cau-long-1022',
    userId: 'user-mhc-1',
    status: 'PRESENT',
    reason: null,
    recordedAt: '2026-10-22T18:02:00+07:00',
    source: 'QR',
    recordedBy: 'user-hr',
  },
  {
    id: 'attendance-5',
    sessionId: 'session-cau-long-1022',
    userId: 'user-mhc-2',
    status: 'PRESENT',
    reason: null,
    recordedAt: '2026-10-22T18:05:00+07:00',
    source: 'QR',
    recordedBy: 'user-hr',
  },
  {
    id: 'attendance-6',
    sessionId: 'session-cau-long-1022',
    userId: 'user-mhc-4',
    status: 'PRESENT',
    reason: null,
    recordedAt: '2026-10-22T18:08:00+07:00',
    source: 'QR',
    recordedBy: 'user-hr',
  },
]

const DEFAULT_MEETINGS: MockMhcMeeting[] = [
  {
    id: 'meeting-mhc-2026-09-25',
    title: 'Họp Hội MHC tháng 9/2026',
    startsAt: '2026-09-25T17:30:00+07:00',
    endsAt: '2026-09-25T18:30:00+07:00',
    location: 'Phòng họp 2 - Tòa nhà Mỹ Lan',
    notes: 'Tổng kết hoạt động rèn luyện tháng 9',
    status: 'COMPLETED',
  },
  {
    id: 'meeting-mhc-2026-10-30',
    title: 'Họp Hội MHC tháng 10/2026',
    startsAt: '2026-10-30T17:30:00+07:00',
    endsAt: '2026-10-30T18:30:00+07:00',
    location: 'Phòng họp 2 - Tòa nhà Mỹ Lan',
    notes: 'Báo cáo kết quả rèn luyện tháng 10 và kế hoạch tháng 11',
    status: 'SCHEDULED',
  },
  {
    id: 'meeting-mhc-2026-11-27',
    title: 'Họp Hội MHC tháng 11/2026',
    startsAt: '2026-11-27T17:30:00+07:00',
    endsAt: '2026-11-27T18:30:00+07:00',
    location: 'Phòng họp 2 - Tòa nhà Mỹ Lan',
    notes: 'Tổng kết năm và định hướng hoạt động 2027',
    status: 'SCHEDULED',
  },
]

const DEFAULT_MEETING_ATTENDANCE: MockMhcMeetingAttendance[] = [
  {
    id: 'meeting-attendance-1',
    meetingId: 'meeting-mhc-2026-09-25',
    userId: 'user-mhc-1',
    status: 'PRESENT',
    reason: null,
    recordedAt: '2026-09-25T18:35:00+07:00',
    recordedBy: 'user-hr',
  },
  {
    id: 'meeting-attendance-2',
    meetingId: 'meeting-mhc-2026-09-25',
    userId: 'user-mhc-2',
    status: 'PRESENT',
    reason: null,
    recordedAt: '2026-09-25T18:35:00+07:00',
    recordedBy: 'user-hr',
  },
  {
    id: 'meeting-attendance-3',
    meetingId: 'meeting-mhc-2026-09-25',
    userId: 'user-mhc-4',
    status: 'ABSENT',
    reason: 'Khám bệnh',
    recordedAt: '2026-09-25T18:35:00+07:00',
    recordedBy: 'user-hr',
  },
]

const DEFAULT_TRAINING_LOGS: MockMhcTrainingLog[] = [
  {
    id: 'training-log-1',
    userId: 'user-mhc-1',
    trainingDate: '2026-10-20',
    durationMinutes: 45,
    activity: 'Chạy bộ tại nhà',
    location: 'Nhà riêng',
    notes: 'Chạy bộ 5 km quanh khu dân cư',
    source: 'SELF',
    createdAt: '2026-10-20T19:00:00+07:00',
  },
  {
    id: 'training-log-2',
    userId: 'user-mhc-1',
    trainingDate: '2026-10-22',
    durationMinutes: 30,
    activity: 'Tập thể lực',
    location: 'Nhà riêng',
    notes: 'Bài tập cơ bản 30 phút',
    source: 'SELF',
    createdAt: '2026-10-22T19:30:00+07:00',
  },
  {
    id: 'training-log-3',
    userId: 'user-mhc-2',
    trainingDate: '2026-10-21',
    durationMinutes: 60,
    activity: 'Đạp xe',
    location: 'Công viên Long Đức',
    notes: 'Đạp xe 12 km',
    source: 'SELF',
    createdAt: '2026-10-21T06:30:00+07:00',
  },
  {
    id: 'training-log-4',
    userId: 'user-mhc-4',
    trainingDate: '2026-10-23',
    durationMinutes: 40,
    activity: 'Yoga',
    location: 'Nhà riêng',
    notes: 'Yoga giãn cơ và hít thở',
    source: 'SELF',
    createdAt: '2026-10-23T20:00:00+07:00',
  },
  {
    id: 'training-log-employee',
    userId: 'user-employee',
    trainingDate: '2026-10-24',
    durationMinutes: 30,
    activity: 'Đi bộ nhanh',
    location: 'Khu dân cư',
    notes: 'Đi bộ 30 phút',
    source: 'SELF',
    createdAt: '2026-10-24T18:00:00+07:00',
  },
]

const DEFAULT_AUDIT: AdminMhcAuditEntry[] = [
  {
    id: 'audit-1',
    action: 'MHC_ATTENDANCE',
    entity_type: 'club_session',
    entity_id: 'session-cau-long-1022',
    detail: '{"status":"PRESENT"}',
    created_at: '2026-10-22T18:08:00+07:00',
    actor_name: 'Trần Thu Hà',
  },
]

function load<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : structuredClone(fallback)
  } catch {
    return structuredClone(fallback)
  }
}

function save<T>(key: string, value: T) {
  localStorage.setItem(key, JSON.stringify(value))
}

export function loadMockMembers() {
  return load(MEMBERS_KEY, DEFAULT_MEMBERS)
}
export function saveMockMembers(members: MockMhcMember[]) {
  save(MEMBERS_KEY, members)
}
export function loadMockAssignments() {
  return load(ASSIGNMENTS_KEY, DEFAULT_ASSIGNMENTS)
}
export function saveMockAssignments(assignments: MockMhcAssignment[]) {
  save(ASSIGNMENTS_KEY, assignments)
}
export function loadMockScreenings() {
  return load(SCREENINGS_KEY, DEFAULT_SCREENINGS)
}
export function saveMockScreenings(screenings: MockMhcScreening[]) {
  save(SCREENINGS_KEY, screenings)
}
export function loadMockSessions() {
  return load(SESSIONS_KEY, DEFAULT_SESSIONS)
}
export function saveMockSessions(sessions: MockMhcSession[]) {
  save(SESSIONS_KEY, sessions)
}
export function loadMockAttendance() {
  return load(ATTENDANCE_KEY, DEFAULT_ATTENDANCE)
}
export function saveMockAttendance(records: MockMhcAttendance[]) {
  save(ATTENDANCE_KEY, records)
}
export function loadMockMeetings() {
  return load(MEETINGS_KEY, DEFAULT_MEETINGS)
}
export function saveMockMeetings(meetings: MockMhcMeeting[]) {
  save(MEETINGS_KEY, meetings)
}
export function loadMockMeetingAttendance() {
  return load(MEETING_ATTENDANCE_KEY, DEFAULT_MEETING_ATTENDANCE)
}
export function saveMockMeetingAttendance(records: MockMhcMeetingAttendance[]) {
  save(MEETING_ATTENDANCE_KEY, records)
}
export function loadMockTrainingLogs() {
  return load(TRAINING_LOGS_KEY, DEFAULT_TRAINING_LOGS)
}
export function saveMockTrainingLogs(logs: MockMhcTrainingLog[]) {
  save(TRAINING_LOGS_KEY, logs)
}
export function loadMockAudit() {
  return load(AUDIT_KEY, DEFAULT_AUDIT)
}
export function saveMockAudit(records: AdminMhcAuditEntry[]) {
  save(AUDIT_KEY, records)
}
export function loadClubEligibility(): Record<string, boolean> {
  return load(ELIGIBILITY_KEY, {})
}
export function saveClubEligibility(overrides: Record<string, boolean>) {
  save(ELIGIBILITY_KEY, overrides)
}
export function findMockUser(employeeIdOrId: string) {
  const normalized = employeeIdOrId.trim().toUpperCase()
  return MOCK_MHC_USERS.find(
    (user) => user.employeeId.toUpperCase() === normalized || user.id === employeeIdOrId.trim(),
  )
}
export function findMockUserById(id: string) {
  return MOCK_MHC_USERS.find((user) => user.id === id)
}
export function activeMockAssignment(memberId: string) {
  return loadMockAssignments().find(
    (assignment) => assignment.memberId === memberId && !assignment.endedAt,
  )
}
export function latestMockScreening(userId: string) {
  return loadMockScreenings()
    .filter((screening) => screening.userId === userId)
    .sort((left, right) => right.year - left.year)[0]
}
export function resetMhcMockStorage() {
  for (const key of [
    MEMBERS_KEY,
    ASSIGNMENTS_KEY,
    SCREENINGS_KEY,
    SESSIONS_KEY,
    ATTENDANCE_KEY,
    MEETINGS_KEY,
    MEETING_ATTENDANCE_KEY,
    TRAINING_LOGS_KEY,
    AUDIT_KEY,
    ELIGIBILITY_KEY,
  ])
    localStorage.removeItem(key)
}

export const MOCK_EXTRA_CLUBS = [
  {
    id: 'bong-da',
    name: 'CLB Bóng đá Mỹ Lan',
    category: 'SPORT',
    description: 'Sân chơi bóng đá phong trào và giải nội bộ hằng quý.',
    memberCount: 120,
    mhcEligible: true,
  },
] as const
