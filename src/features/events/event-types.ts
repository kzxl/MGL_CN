/** Model sự kiện — dữ liệu mẫu năm 2026, chuẩn hóa cho API thật sau này. */

export type EventFormat = 'OFFLINE' | 'ONLINE' | 'HYBRID'

export type EventStatus = 'UPCOMING' | 'ONGOING' | 'COMPLETED' | 'CANCELLED'

export type RegistrationAvailability =
  'AVAILABLE' | 'ALMOST_FULL' | 'FULL_WAITLIST' | 'REGISTRATION_CLOSED'

export type EmployeeRegistrationStatus =
  'NOT_REGISTERED' | 'REGISTERED' | 'WAITLISTED' | 'REMINDER_SET'

export type EventCategory = 'SPORTS' | 'LEARNING' | 'CULTURE' | 'CHARITY' | 'ENTERTAINMENT'

export interface EventAgendaItem {
  id: string
  /** Khung giờ hiển thị, ví dụ "07:30 – 08:00" */
  time: string
  title: string
  description: string
  location?: string
}

export interface EventHighlight {
  title: string
  description: string
}

export interface EventPrize {
  rank: string
  value: string
  description: string
}

export interface EventContact {
  name: string
  role: string
  phone: string
  email?: string
}

export interface EventItem {
  id: string
  title: string
  shortDescription: string
  description: string
  category: EventCategory
  format: EventFormat
  /** ISO date string */
  startAt: string
  endAt: string
  registrationDeadline: string
  /** Ngày công bố — dùng cho sắp xếp "mới nhất" */
  publishedAt: string
  locationName: string
  locationAddress: string
  organizer: string
  hostDepartment: string
  imageUrl: string
  capacity: number
  registeredCount: number
  waitlistCount: number
  engagementPoints: number
  tags: string[]
  status: EventStatus
  /** Tình trạng chỗ của sự kiện */
  availability: RegistrationAvailability
  /** Trạng thái đăng ký của nhân viên hiện tại (mock) */
  registrationStatus: EmployeeRegistrationStatus
  isFeatured: boolean
  isSaved: boolean
  agenda: EventAgendaItem[]
  highlights: EventHighlight[]
  participationRequirements: string[]
  benefits: string[]
  prizes?: EventPrize[]
  contact: EventContact
  relatedEventIds: string[]
}

/* ===== Nhãn tiếng Việt — không hiển thị enum thô ra UI ===== */

export const EVENT_CATEGORY_LABELS: Record<string, string> = {
  SPORTS: 'Thể thao',
  SPORT: 'Thể thao',
  LEARNING: 'Học tập & Đổi mới',
  CULTURE: 'Văn hóa & Đời sống',
  CHARITY: 'Thiện nguyện',
  VOLUNTEER: 'Thiện nguyện',
  ENTERTAINMENT: 'Giải trí & Gắn kết',
  LIFESTYLE: 'Giải trí & Gắn kết',
  TECH: 'Công nghệ & Đổi mới',
  ART: 'Nhiếp ảnh & Truyền thông',
}

export const EVENT_CATEGORY_ORDER: EventCategory[] = [
  'SPORTS',
  'LEARNING',
  'CULTURE',
  'CHARITY',
  'ENTERTAINMENT',
]

export const EVENT_FORMAT_LABELS: Record<EventFormat, string> = {
  OFFLINE: 'Trực tiếp',
  ONLINE: 'Trực tuyến',
  HYBRID: 'Kết hợp (Hybrid)',
}

export const EVENT_STATUS_LABELS: Record<EventStatus, string> = {
  UPCOMING: 'Sắp diễn ra',
  ONGOING: 'Đang diễn ra',
  COMPLETED: 'Đã kết thúc',
  CANCELLED: 'Đã hủy',
}

export const AVAILABILITY_LABELS: Record<RegistrationAvailability, string> = {
  AVAILABLE: 'Đang mở đăng ký',
  ALMOST_FULL: 'Sắp hết chỗ',
  FULL_WAITLIST: 'Đã đầy — Danh sách chờ',
  REGISTRATION_CLOSED: 'Đã đóng đăng ký',
}

export const REGISTRATION_STATUS_LABELS: Record<EmployeeRegistrationStatus, string> = {
  NOT_REGISTERED: 'Chưa đăng ký',
  REGISTERED: 'Đã đăng ký',
  WAITLISTED: 'Đang trong danh sách chờ',
  REMINDER_SET: 'Đã đặt nhắc lịch',
}

/** Nhóm thời gian theo tháng của bộ dữ liệu 2026 (mặc định = mọi thời gian). */
export const EVENT_TIME_GROUPS = ['2026-09', '2026-10', '2026-11', '2026-12'] as const
export type EventTimeGroup = (typeof EVENT_TIME_GROUPS)[number]

export const EVENT_TIME_GROUP_LABELS: Record<EventTimeGroup, string> = {
  '2026-09': 'Tháng 9/2026',
  '2026-10': 'Tháng 10/2026',
  '2026-11': 'Tháng 11/2026',
  '2026-12': 'Tháng 12/2026',
}

export type EventSort = 'soonest' | 'newest' | 'mostRegistered' | 'mostPoints'

export const EVENT_SORT_OPTIONS: ReadonlyArray<{ value: EventSort; label: string }> = [
  { value: 'soonest', label: 'Sắp diễn ra gần nhất' },
  { value: 'newest', label: 'Mới công bố gần đây' },
  { value: 'mostRegistered', label: 'Nhiều người đăng ký nhất' },
  { value: 'mostPoints', label: 'Nhiều điểm gắn kết nhất' },
]

/** Số chỗ còn lại (âm nghĩa đã vượt sức chứa). */
export function getRemainingSpots(event: EventItem): number {
  return Math.max(event.capacity - event.registeredCount, 0)
}
