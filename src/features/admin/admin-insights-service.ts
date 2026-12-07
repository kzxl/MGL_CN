import { loadApprovals } from '@/features/admin/admin-storage'
import { CLUBS } from '@/features/clubs/mock-clubs-data'
import { MOCK_EVENTS } from '@/features/events/mock-events-data'
import { apiDownload, apiRequest, isApiMode } from '@/lib/api-client'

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

const TREND = [42, 54, 47, 66, 74, 88, 84, 80]

const MOCK_DEPARTMENTS = [
  { name: 'R&D Mực in & Hóa chất', total: 310, rate: 88 },
  { name: 'Công nghệ số & IoT', total: 280, rate: 84 },
  { name: 'Văn phòng & Nhân sự', total: 240, rate: 81 },
  { name: 'Kỹ thuật & Bảo trì', total: 320, rate: 72 },
  { name: 'Sản xuất Bao bì', total: 270, rate: 65 },
]

const CATEGORY_LABELS: Record<string, string> = {
  SPORTS: 'Thể thao',
  SPORT: 'Thể thao',
  LEARNING: 'Học tập & đổi mới',
  CULTURE: 'Văn hóa & đời sống',
  CHARITY: 'Thiện nguyện',
  VOLUNTEER: 'Thiện nguyện',
  ENTERTAINMENT: 'Giải trí & gắn kết',
  LIFESTYLE: 'Giải trí & gắn kết',
  TECH: 'Công nghệ & đổi mới',
  ART: 'Nhiếp ảnh & truyền thông',
  MEDIA: 'Truyền thông',
}

export function categoryLabel(category: string): string {
  return CATEGORY_LABELS[category] ?? category
}

function percent(part: number, total: number, digits = 0): number {
  if (total <= 0) return 0
  const factor = 10 ** digits
  return Math.round((part / total) * 100 * factor) / factor
}

function mockDepartments() {
  return MOCK_DEPARTMENTS.map((department) => ({
    ...department,
    participants: Math.round((department.total * department.rate) / 100),
  }))
}

function categoryBreakdown() {
  const totals = new Map<string, { events: number; registrations: number }>()
  for (const event of MOCK_EVENTS) {
    const current = totals.get(event.category) ?? { events: 0, registrations: 0 }
    current.events += 1
    current.registrations += event.registeredCount
    totals.set(event.category, current)
  }
  const allRegistrations = [...totals.values()].reduce((sum, item) => sum + item.registrations, 0)
  return [...totals.entries()]
    .map(([category, value]) => ({
      category,
      events: value.events,
      registrations: value.registrations,
      share: percent(value.registrations, allRegistrations),
    }))
    .sort((left, right) => right.registrations - left.registrations)
}

export function createMockAdminMetrics(): AdminMetrics {
  const upcoming = MOCK_EVENTS.filter((event) => event.status === 'UPCOMING')
  const capacity = upcoming.reduce((sum, event) => sum + event.capacity, 0)
  const registered = upcoming.reduce((sum, event) => sum + event.registeredCount, 0)
  const approvals = loadApprovals()
  const activeRegistrations = MOCK_EVENTS.reduce((sum, event) => sum + event.registeredCount, 0)

  return {
    employees: { total: 1420, active: 1186, onboarded: 1398 },
    events: {
      total: MOCK_EVENTS.length,
      published: MOCK_EVENTS.filter((event) => event.status !== 'CANCELLED').length,
      upcoming: upcoming.length,
    },
    registrations: {
      total: activeRegistrations,
      active: activeRegistrations,
      checkedIn: Math.round(activeRegistrations * 0.864),
      cancelled: 12,
    },
    participationRate: percent(registered, capacity),
    checkinRate: 86.4,
    clubs: {
      active: CLUBS.length,
      memberships: CLUBS.reduce((sum, club) => sum + club.memberCount, 0),
    },
    approvals: {
      pending: approvals.filter((item) => item.status === 'PENDING').length,
      total: approvals.length,
    },
    weeklyTrend: TREND.map((value, index) => ({
      label: `T${index + 1}`,
      registrations: value,
      checkins: Math.round(value * 0.86),
    })),
    departments: mockDepartments(),
    lowRegistrationEvents: upcoming
      .map((event) => ({
        id: event.id,
        title: event.title,
        startAt: event.startAt,
        location: event.locationName,
        capacity: event.capacity,
        registeredCount: event.registeredCount,
        rate: percent(event.registeredCount, event.capacity),
      }))
      .filter((event) => event.rate < 55)
      .sort((left, right) => left.rate - right.rate)
      .slice(0, 3),
    topClubs: [...CLUBS]
      .sort((left, right) => right.memberCount - left.memberCount)
      .slice(0, 4)
      .map((club) => ({
        id: club.id,
        name: club.name,
        category: club.category,
        memberCount: club.memberCount,
      })),
    recentApprovals: approvals.slice(0, 6).map((item) => ({
      id: item.id,
      type: item.type,
      title: item.title,
      requester: item.requester,
      status: item.status,
      createdAt: item.createdAt,
    })),
    activity: [
      {
        id: 'activity-1',
        text: 'Đã duyệt mở cổng check-in Hội thao AI.',
        at: '2026-09-24T09:30:00+07:00',
      },
      {
        id: 'activity-2',
        text: 'Hệ thống đồng bộ 45 lượt điểm danh QR.',
        at: '2026-09-24T08:15:00+07:00',
      },
      {
        id: 'activity-3',
        text: 'Ban Giám đốc phê duyệt quỹ phúc lợi.',
        at: '2026-09-23T16:40:00+07:00',
      },
    ],
  }
}

export function createMockAdminReport(): AdminReport {
  const totalRegistrations = MOCK_EVENTS.reduce((sum, event) => sum + event.registeredCount, 0)
  const departments = mockDepartments()
  return {
    generatedAt: new Date().toISOString(),
    range: { from: null, to: null },
    summary: {
      totalRegistrations,
      activeRegistrations: totalRegistrations,
      checkedIn: Math.round(totalRegistrations * 0.864),
      cancelled: 12,
      totalEvents: MOCK_EVENTS.length,
      publishedEvents: MOCK_EVENTS.filter((event) => event.status !== 'CANCELLED').length,
      totalClubs: CLUBS.length,
      totalMembers: CLUBS.reduce((sum, club) => sum + club.memberCount, 0),
      participationRate: 73.6,
      checkinRate: 86.4,
      averageParticipantsPerEvent: Math.round(totalRegistrations / MOCK_EVENTS.length),
    },
    departments,
    categories: categoryBreakdown(),
  }
}

export async function getAdminMetrics(): Promise<AdminMetrics> {
  if (!isApiMode()) return createMockAdminMetrics()
  const response = await apiRequest<{ data: AdminMetrics }>('/admin/metrics')
  return response.data
}

export async function getAdminReport(range?: { from?: string; to?: string }): Promise<AdminReport> {
  if (!isApiMode()) return createMockAdminReport()
  const params = new URLSearchParams()
  if (range?.from) params.set('from', range.from)
  if (range?.to) params.set('to', range.to)
  const qs = params.toString() ? `?${params.toString()}` : ''
  const response = await apiRequest<{ data: AdminReport }>(`/admin/reports${qs}`)
  return response.data
}

function csvCell(value: string | number): string {
  const text = String(value)
  return /[",\n]/.test(text) ? `"${text.replaceAll('"', '""')}"` : text
}

function triggerDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = filename
  anchor.click()
  URL.revokeObjectURL(url)
}

export async function downloadAdminReportCsv(range?: { from?: string; to?: string }): Promise<void> {
  if (isApiMode()) {
    const params = new URLSearchParams()
    if (range?.from) params.set('from', range.from)
    if (range?.to) params.set('to', range.to)
    const qs = params.toString() ? `?${params.toString()}` : ''
    const blob = await apiDownload(`/admin/reports/export${qs}`)
    triggerDownload(blob, 'my-lan-connect-report.csv')
    return
  }
  const report = createMockAdminReport()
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
    ['Câu lạc bộ', report.summary.totalClubs],
    ['Lượt thành viên CLB', report.summary.totalMembers],
    ['Tỷ lệ tham gia (%)', report.summary.participationRate],
    ['Tỷ lệ check-in (%)', report.summary.checkinRate],
    [],
    ['Khối ban', 'Nhân viên', 'Người tham gia', 'Tỷ lệ (%)'],
    ...report.departments.map((item) => [item.name, item.total, item.participants, item.rate]),
    [],
    ['Danh mục', 'Số sự kiện', 'Lượt đăng ký', 'Tỷ trọng (%)'],
    ...report.categories.map((item) => [
      categoryLabel(item.category),
      item.events,
      item.registrations,
      item.share,
    ]),
  ]
  const csv = `\uFEFF${rows.map((row) => row.map(csvCell).join(',')).join('\n')}\n`
  triggerDownload(new Blob([csv], { type: 'text/csv;charset=utf-8' }), 'bao-cao-gan-ket-my-lan.csv')
}
