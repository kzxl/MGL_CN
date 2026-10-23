import type { AppDatabase } from './data-store.js'

export interface AdminMetrics {
  employees: { total: number; active: number; onboarded: number }
  events: { total: number; published: number; upcoming: number }
  registrations: { total: number; active: number; checkedIn: number; cancelled: number }
  participationRate: number
  checkinRate: number
  clubs: { active: number; memberships: number }
  approvals: { pending: number; total: number }
  weeklyTrend: Array<{ label: string; registrations: number; checkins: number }>
  departments: Array<{ name: string; total: number; participants: number; rate: number }>
  lowRegistrationEvents: Array<{
    id: string
    title: string
    startAt: string
    location: string
    capacity: number
    registeredCount: number
    rate: number
  }>
  topClubs: Array<{ id: string; name: string; category: string; memberCount: number }>
  recentApprovals: Array<{
    id: string
    type: string
    title: string
    requester: string
    status: string
    createdAt: string
  }>
  activity: Array<{ id: string; text: string; at: string }>
}

export interface AdminReport {
  generatedAt: string
  range: { from: string | null; to: string | null }
  summary: {
    totalRegistrations: number
    activeRegistrations: number
    checkedIn: number
    cancelled: number
    totalEvents: number
    publishedEvents: number
    totalClubs: number
    totalMembers: number
    participationRate: number
    checkinRate: number
    averageParticipantsPerEvent: number
  }
  departments: Array<{ name: string; total: number; participants: number; rate: number }>
  categories: Array<{ category: string; events: number; registrations: number; share: number }>
}

type UserRow = {
  id: string
  full_name: string
  department: string
  completed_onboarding: number
}

type EventRow = {
  id: string
  title: string
  category: string
  start_at: string
  location: string
  capacity: number
  registered_count: number
  status: string
}

type RegistrationRow = {
  id: string
  event_id: string
  user_id: string
  status: string
  registered_at: string
  checked_in_at: string | null
}

type ClubRow = {
  id: string
  name: string
  category: string
  member_count: number
  status: string
}

type ApprovalRow = {
  id: string
  type: string
  title: string
  requester: string
  status: string
  reviewed_by: string | null
  reviewed_at: string | null
  created_at: string
}

const ACTIVE_STATUSES = new Set(['REGISTERED', 'CHECKED_IN'])
const WEEK_MS = 7 * 24 * 60 * 60 * 1000

function percent(part: number, total: number, digits = 1): number {
  if (total <= 0) return 0
  const factor = 10 ** digits
  return Math.round((part / total) * 100 * factor) / factor
}

function weekBuckets(now: number) {
  return Array.from({ length: 8 }, (_value, index) => {
    const end = now - (7 - index) * WEEK_MS
    return { label: `T${index + 1}`, start: end - WEEK_MS, end }
  })
}

function departmentBreakdown(
  users: UserRow[],
  registrations: RegistrationRow[],
  from?: number,
  to?: number,
) {
  const participantsByDepartment = new Map<string, Set<string>>()
  for (const registration of registrations) {
    if (!ACTIVE_STATUSES.has(registration.status)) continue
    const timestamp = new Date(registration.registered_at).getTime()
    if (from !== undefined && timestamp < from) continue
    if (to !== undefined && timestamp > to) continue
    const user = users.find((item) => item.id === registration.user_id)
    if (!user) continue
    const current = participantsByDepartment.get(user.department) ?? new Set<string>()
    current.add(user.id)
    participantsByDepartment.set(user.department, current)
  }

  const totals = new Map<string, number>()
  for (const user of users) totals.set(user.department, (totals.get(user.department) ?? 0) + 1)

  return [...totals.entries()]
    .map(([name, total]) => {
      const participants = participantsByDepartment.get(name)?.size ?? 0
      return { name, total, participants, rate: percent(participants, total, 0) }
    })
    .sort((left, right) => right.rate - left.rate)
}

export async function computeAdminMetrics(database: AppDatabase): Promise<AdminMetrics> {
  const now = Date.now()
  const [users, events, registrations, clubs, approvals] = await Promise.all([
    database.all<UserRow>(
      'SELECT id,full_name,department,completed_onboarding FROM users ORDER BY full_name',
    ),
    database.all<EventRow>(
      'SELECT id,title,category,start_at,location,capacity,registered_count,status FROM events ORDER BY start_at ASC',
    ),
    database.all<RegistrationRow>(
      'SELECT id,event_id,user_id,status,registered_at,checked_in_at FROM registrations',
    ),
    database.all<ClubRow>(
      'SELECT id,name,category,member_count,status FROM clubs ORDER BY member_count DESC',
    ),
    database.all<ApprovalRow>(
      'SELECT id,type,title,requester,status,reviewed_by,reviewed_at,created_at FROM approvals ORDER BY created_at DESC',
    ),
  ])

  const publishedEvents = events.filter((event) => event.status === 'PUBLISHED')
  const upcomingEvents = publishedEvents.filter(
    (event) => new Date(event.start_at).getTime() >= now,
  )
  const activeRegistrations = registrations.filter((item) => ACTIVE_STATUSES.has(item.status))
  const checkedIn = registrations.filter((item) => item.status === 'CHECKED_IN')
  const cancelled = registrations.filter((item) => item.status === 'CANCELLED')

  const capacity = publishedEvents.reduce((sum, event) => sum + event.capacity, 0)
  const registeredSeats = publishedEvents.reduce((sum, event) => sum + event.registered_count, 0)

  const activeUserIds = new Set<string>()
  for (const registration of activeRegistrations) activeUserIds.add(registration.user_id)
  const memberships = clubs.reduce((sum, club) => sum + club.member_count, 0)

  const buckets = weekBuckets(now)
  const weeklyTrend = buckets.map((bucket) => ({
    label: bucket.label,
    registrations: registrations.filter((item) => {
      const timestamp = new Date(item.registered_at).getTime()
      return timestamp >= bucket.start && timestamp < bucket.end && item.status !== 'CANCELLED'
    }).length,
    checkins: registrations.filter((item) => {
      if (!item.checked_in_at) return false
      const timestamp = new Date(item.checked_in_at).getTime()
      return timestamp >= bucket.start && timestamp < bucket.end
    }).length,
  }))

  const eventById = new Map(events.map((event) => [event.id, event]))
  const userNameById = new Map(users.map((user) => [user.id, user.full_name]))

  const lowRegistrationEvents = upcomingEvents
    .map((event) => ({
      id: event.id,
      title: event.title,
      startAt: event.start_at,
      location: event.location,
      capacity: event.capacity,
      registeredCount: event.registered_count,
      rate: percent(event.registered_count, event.capacity, 0),
    }))
    .filter((event) => event.rate < 55)
    .sort((left, right) => left.rate - right.rate)
    .slice(0, 3)

  const activity: AdminMetrics['activity'] = [
    ...checkedIn
      .filter((item) => item.checked_in_at)
      .map((item) => ({
        id: `checkin-${item.id}`,
        text: `${userNameById.get(item.user_id) ?? 'Nhân viên'} đã check-in ${
          eventById.get(item.event_id)?.title ?? 'sự kiện'
        }`,
        at: item.checked_in_at as string,
      })),
    ...approvals
      .filter((item) => item.status !== 'PENDING' && item.reviewed_at)
      .map((item) => ({
        id: `approval-${item.id}`,
        text: `${item.reviewed_by ? (userNameById.get(item.reviewed_by) ?? 'Quản trị viên') : 'Quản trị viên'} đã ${
          item.status === 'APPROVED' ? 'duyệt' : 'từ chối'
        } ${item.title}`,
        at: item.reviewed_at as string,
      })),
  ]
    .sort((left, right) => right.at.localeCompare(left.at))
    .slice(0, 4)

  return {
    employees: {
      total: users.length,
      active: activeUserIds.size,
      onboarded: users.filter((user) => Boolean(user.completed_onboarding)).length,
    },
    events: {
      total: events.length,
      published: publishedEvents.length,
      upcoming: upcomingEvents.length,
    },
    registrations: {
      total: registrations.length,
      active: activeRegistrations.length,
      checkedIn: checkedIn.length,
      cancelled: cancelled.length,
    },
    participationRate: percent(registeredSeats, capacity, 0),
    checkinRate: percent(checkedIn.length, activeRegistrations.length, 0),
    clubs: {
      active: clubs.filter((club) => club.status === 'ACTIVE').length,
      memberships,
    },
    approvals: {
      pending: approvals.filter((item) => item.status === 'PENDING').length,
      total: approvals.length,
    },
    weeklyTrend,
    departments: departmentBreakdown(users, registrations),
    lowRegistrationEvents,
    topClubs: clubs.slice(0, 4).map((club) => ({
      id: club.id,
      name: club.name,
      category: club.category,
      memberCount: club.member_count,
    })),
    recentApprovals: approvals.slice(0, 6).map((item) => ({
      id: item.id,
      type: item.type,
      title: item.title,
      requester: item.requester,
      status: item.status,
      createdAt: item.created_at,
    })),
    activity,
  }
}

export interface ReportRange {
  from?: string
  to?: string
}

export async function computeAdminReport(
  database: AppDatabase,
  range: ReportRange = {},
): Promise<AdminReport> {
  const from = range.from ? new Date(range.from).getTime() : undefined
  const to = range.to ? new Date(range.to).getTime() : undefined
  const [users, events, registrations, clubs] = await Promise.all([
    database.all<UserRow>('SELECT id,full_name,department,completed_onboarding FROM users'),
    database.all<EventRow>(
      'SELECT id,title,category,start_at,location,capacity,registered_count,status FROM events',
    ),
    database.all<RegistrationRow>(
      'SELECT id,event_id,user_id,status,registered_at,checked_in_at FROM registrations',
    ),
    database.all<ClubRow>('SELECT id,name,category,member_count,status FROM clubs'),
  ])

  const filtered = registrations.filter((registration) => {
    const timestamp = new Date(registration.registered_at).getTime()
    if (from !== undefined && timestamp < from) return false
    if (to !== undefined && timestamp > to) return false
    return true
  })
  const publishedEvents = events.filter((event) => event.status === 'PUBLISHED')
  const activeRegistrations = filtered.filter((item) => ACTIVE_STATUSES.has(item.status))
  const checkedIn = filtered.filter((item) => item.status === 'CHECKED_IN')
  const cancelled = filtered.filter((item) => item.status === 'CANCELLED')
  const totalRegistrations = publishedEvents.reduce((sum, event) => sum + event.registered_count, 0)
  const totalCapacity = publishedEvents.reduce((sum, event) => sum + event.capacity, 0)

  const registrationsByEvent = new Map<string, number>()
  for (const registration of activeRegistrations)
    registrationsByEvent.set(
      registration.event_id,
      (registrationsByEvent.get(registration.event_id) ?? 0) + 1,
    )

  const categoryTotals = new Map<string, { events: number; registrations: number }>()
  for (const event of publishedEvents) {
    const current = categoryTotals.get(event.category) ?? { events: 0, registrations: 0 }
    current.events += 1
    current.registrations += event.registered_count
    categoryTotals.set(event.category, current)
  }
  const categoryRegistrationTotal = [...categoryTotals.values()].reduce(
    (sum, item) => sum + item.registrations,
    0,
  )

  return {
    generatedAt: new Date().toISOString(),
    range: { from: range.from ?? null, to: range.to ?? null },
    summary: {
      totalRegistrations,
      activeRegistrations: activeRegistrations.length,
      checkedIn: checkedIn.length,
      cancelled: cancelled.length,
      totalEvents: events.length,
      publishedEvents: publishedEvents.length,
      totalClubs: clubs.length,
      totalMembers: clubs.reduce((sum, club) => sum + club.member_count, 0),
      participationRate: percent(totalRegistrations, totalCapacity, 0),
      checkinRate: percent(checkedIn.length, activeRegistrations.length, 1),
      averageParticipantsPerEvent: publishedEvents.length
        ? Math.round(totalRegistrations / publishedEvents.length)
        : 0,
    },
    departments: departmentBreakdown(users, filtered, from, to),
    categories: [...categoryTotals.entries()]
      .map(([category, value]) => ({
        category,
        events: value.events,
        registrations: value.registrations,
        share: percent(value.registrations, categoryRegistrationTotal, 0),
      }))
      .sort((left, right) => right.registrations - left.registrations),
  }
}

function csvCell(value: string | number): string {
  const text = String(value)
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

export function buildReportCsv(report: AdminReport): string {
  const rows: Array<Array<string | number>> = [
    ['Báo cáo gắn kết Mỹ Lan Connect'],
    ['Tạo lúc', report.generatedAt],
    [],
    ['Chỉ số', 'Giá trị'],
    ['Tổng lượt ghi danh', report.summary.totalRegistrations],
    ['Đăng ký còn hiệu lực', report.summary.activeRegistrations],
    ['Đã check-in', report.summary.checkedIn],
    ['Đã hủy', report.summary.cancelled],
    ['Tổng sự kiện', report.summary.totalEvents],
    ['Sự kiện đã công bố', report.summary.publishedEvents],
    ['Câu lạc bộ', report.summary.totalClubs],
    ['Lượt thành viên CLB', report.summary.totalMembers],
    ['Tỷ lệ tham gia (%)', report.summary.participationRate],
    ['Tỷ lệ check-in (%)', report.summary.checkinRate],
    ['Trung bình người/sự kiện', report.summary.averageParticipantsPerEvent],
    [],
    ['Khối ban', 'Nhân viên', 'Người tham gia', 'Tỷ lệ (%)'],
    ...report.departments.map((item) => [item.name, item.total, item.participants, item.rate]),
    [],
    ['Danh mục', 'Số sự kiện', 'Lượt đăng ký', 'Tỷ trọng (%)'],
    ...report.categories.map((item) => [
      item.category,
      item.events,
      item.registrations,
      item.share,
    ]),
  ]
  return `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\n')}\n`
}
