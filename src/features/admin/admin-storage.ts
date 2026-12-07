export type ApprovalStatus = 'PENDING' | 'APPROVED' | 'REJECTED'

export interface ApprovalItem {
  id: string
  type: 'CLUB' | 'BUDGET' | 'CONTENT'
  title: string
  requester: string
  detail: string
  createdAt: string
  status: ApprovalStatus
  createdClubId?: string
  payload?: string | null
  reviewedBy?: string | null
  reviewedAt?: string | null
  reviewNote?: string | null
}

export interface AdminEventDraft {
  id: string
  title: string
  category: string
  startAt: string
  location: string
  capacity: number
  description: string
  status: 'DRAFT' | 'PUBLISHED'
}

const APPROVAL_KEY = 'mylan-connect:admin-approvals:v1'
const EVENT_DRAFT_KEY = 'mylan-connect:admin-event-drafts:v1'
const SETTINGS_KEY = 'mylan-connect:admin-settings:v1'

const DEFAULT_APPROVALS: ApprovalItem[] = [
  {
    id: 'approval-club-chess',
    type: 'CLUB',
    title: 'CLB Cờ vua & Tư duy chiến thuật',
    requester: 'Đỗ Hoàng Minh · QA',
    detail: '12 thành viên sáng lập · sinh hoạt tối Thứ Tư',
    createdAt: '2026-09-24T08:10:00+07:00',
    status: 'PENDING',
  },
  {
    id: 'approval-budget-badminton',
    type: 'BUDGET',
    title: 'Kinh phí quý IV · CLB Cầu lông',
    requester: 'Lê Hữu Phước · Đội trưởng',
    detail: '12.500.000 VNĐ cho vợt, cầu và giải nội bộ',
    createdAt: '2026-09-24T07:20:00+07:00',
    status: 'PENDING',
  },
  {
    id: 'approval-content-green',
    type: 'CONTENT',
    title: 'Recap hành trình Rừng ngập mặn',
    requester: 'Ban Truyền thông nội bộ',
    detail: 'Bài viết và bộ ảnh chiến dịch trồng cây',
    createdAt: '2026-09-23T16:30:00+07:00',
    status: 'PENDING',
  },
]

export interface AdminSettings {
  emailNotifications: boolean
  approvalDigest: boolean
  automaticCheckin: boolean
  requireTwoApprovers: boolean
  portalName?: string
  supportEmail?: string
  helpdeskPhone?: string
  timezone?: string
}

export const DEFAULT_SETTINGS: AdminSettings = {
  emailNotifications: true,
  approvalDigest: true,
  automaticCheckin: true,
  requireTwoApprovers: false,
  portalName: 'Mỹ Lan Connect',
  supportEmail: 'vanhoa@mylan.vn',
  helpdeskPhone: '8888',
  timezone: 'GMT+7 · Asia/Ho_Chi_Minh',
}

function read<T>(key: string, fallback: T): T {
  try {
    const value = localStorage.getItem(key)
    return value ? (JSON.parse(value) as T) : fallback
  } catch {
    return fallback
  }
}

export function loadApprovals(): ApprovalItem[] {
  return read(APPROVAL_KEY, DEFAULT_APPROVALS)
}
export function updateApproval(id: string, status: ApprovalStatus, note?: string): ApprovalItem[] {
  const next = loadApprovals().map((item) =>
    item.id === id
      ? {
          ...item,
          status,
          reviewNote: note ?? null,
          reviewedAt: new Date().toISOString(),
        }
      : item,
  )
  localStorage.setItem(APPROVAL_KEY, JSON.stringify(next))
  return next
}
export function loadEventDrafts(): AdminEventDraft[] {
  return read(EVENT_DRAFT_KEY, [])
}
export function saveEventDraft(draft: AdminEventDraft): void {
  const current = loadEventDrafts()
  localStorage.setItem(
    EVENT_DRAFT_KEY,
    JSON.stringify([draft, ...current.filter((item) => item.id !== draft.id)]),
  )
}
export function loadAdminSettings(): AdminSettings {
  return read(SETTINGS_KEY, DEFAULT_SETTINGS)
}
export function saveAdminSettings(settings: AdminSettings): void {
  localStorage.setItem(SETTINGS_KEY, JSON.stringify(settings))
}
