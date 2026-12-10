import {
  Bell,
  Calendar,
  Compass,
  Crown,
  Home,
  LayoutDashboard,
  Ticket,
  User,
  Users,
  QrCode,
  HeartPulse,
  Terminal,
  ClipboardCheck,
  BarChart3,
  Activity,
  Settings,
  ListTree,
  FileCheck2,
  HeartHandshake,
  CalendarPlus,
  Plus,
  Trophy,
  MessageSquare,
  type LucideIcon,
} from 'lucide-react'

import type { UserRole } from '@/features/auth/auth-types'

export interface NavItem {
  /** Khóa ổn định để lưu cấu hình ẩn/hiện và thứ tự trong database. */
  key?: string
  label: string
  to: string
  icon: LucideIcon
  /** Route khớp chính xác (dùng cho "/" tránh match tất cả) */
  end?: boolean
  /** Nếu có, chỉ hiển thị khi người dùng có một trong các vai trò này. */
  roles?: UserRole[]
  /** Phân nhóm hiển thị trên sidebar quản trị. */
  section?: string
  /** Vẽ đường phân cách sau mục này trong sidebar. */
  dividerAfter?: boolean
}

/** Bottom navigation mobile — khớp thiết kế mobile trong UI_UX */
export const EMPLOYEE_BOTTOM_NAV: NavItem[] = [
  { key: 'home', label: 'Trang chủ', to: '/', icon: Home, end: true },
  { key: 'events', label: 'Khám phá', to: '/events', icon: Compass },
  { key: 'calendar', label: 'Lịch', to: '/calendar', icon: Calendar },
  { key: 'community', label: 'Cộng đồng', to: '/community', icon: Users },
  { key: 'profile', label: 'Cá nhân', to: '/profile', icon: User },
]

/** Sidebar navigation employee trên desktop — sắp xếp theo 3 nhóm logic */
export const EMPLOYEE_SIDEBAR_NAV: NavItem[] = [
  // Nhóm 1: Kết nối & Tương tác hằng ngày
  { key: 'home', label: 'Trang chủ', to: '/', icon: Home, end: true },
  { key: 'community', label: 'Cộng đồng', to: '/community', icon: HeartHandshake },
  { key: 'chat', label: 'MLG Chat', to: '/chat', icon: MessageSquare },
  { key: 'clubs', label: 'Câu lạc bộ', to: '/clubs', icon: Users },
  { key: 'leaderboard', label: 'Bảng vàng', to: '/leaderboard', icon: Crown, dividerAfter: true },

  // Nhóm 2: Hoạt động & Lịch cá nhân
  { key: 'events', label: 'Sự kiện', to: '/events', icon: Calendar },
  { key: 'tournaments', label: 'Giải đấu', to: '/tournaments', icon: Trophy },
  { key: 'calendar', label: 'Lịch của tôi', to: '/calendar', icon: Calendar },
  { key: 'tickets', label: 'Vé của tôi', to: '/my-tickets', icon: Ticket },
  { key: 'mhc', label: 'Hội MHC', to: '/mhc', icon: HeartPulse, dividerAfter: true },

  // Nhóm 3: Cá nhân & Quản trị
  { key: 'notifications', label: 'Thông báo', to: '/notifications', icon: Bell },
  { key: 'profile', label: 'Hồ sơ', to: '/profile', icon: User, end: true },
  {
    key: 'admin',
    label: 'Quản trị',
    to: '/admin',
    icon: LayoutDashboard,
    roles: ['HR', 'ADMIN'],
  },
  {
    key: 'mhc-admin',
    label: 'Quản trị Hội MHC',
    to: '/admin/mhc',
    icon: HeartPulse,
    roles: ['MHC_MANAGER'],
  },
]

/** Sidebar navigation admin — phân 4 nhóm rõ ràng */
export const ADMIN_SIDEBAR_NAV: NavItem[] = [
  {
    section: 'Điều hành',
    label: 'Tổng quan',
    to: '/admin',
    icon: LayoutDashboard,
    end: true,
    roles: ['HR', 'ADMIN'],
  },
  {
    section: 'Điều hành',
    label: 'Phê duyệt',
    to: '/admin/approvals',
    icon: ClipboardCheck,
    roles: ['HR', 'ADMIN'],
  },
  {
    section: 'Vận hành',
    label: 'Sự kiện',
    to: '/admin/events',
    icon: CalendarPlus,
    roles: ['HR', 'ADMIN'],
  },
  {
    section: 'Vận hành',
    label: 'Check-in',
    to: '/admin/checkin',
    icon: QrCode,
    roles: ['HR', 'ADMIN'],
  },
  {
    section: 'Vận hành',
    label: 'Câu lạc bộ',
    to: '/admin/clubs',
    icon: Users,
    roles: ['HR', 'ADMIN'],
  },
  {
    section: 'Vận hành',
    label: 'Thống kê CLB',
    to: '/admin/club-stats',
    icon: Activity,
    roles: ['HR', 'ADMIN'],
  },
  {
    section: 'Vận hành',
    label: 'Hội MHC',
    to: '/admin/mhc',
    icon: HeartPulse,
    roles: ['HR', 'ADMIN', 'MHC_MANAGER'],
  },
  {
    section: 'Nhân sự & Phân tích',
    label: 'Thành viên',
    to: '/admin/members',
    icon: Users,
    roles: ['HR', 'ADMIN'],
  },
  {
    section: 'Nhân sự & Phân tích',
    label: 'Báo cáo',
    to: '/admin/reports',
    icon: BarChart3,
    roles: ['HR', 'ADMIN'],
  },
  {
    section: 'Hệ thống',
    label: 'Danh mục',
    to: '/admin/navigation',
    icon: ListTree,
    roles: ['HR', 'ADMIN'],
  },
  {
    section: 'Hệ thống',
    label: 'Tài liệu & ISO',
    to: '/admin/iso-docs',
    icon: FileCheck2,
    roles: ['HR', 'ADMIN'],
  },
  {
    section: 'Hệ thống',
    label: 'Cài đặt',
    to: '/admin/settings',
    icon: Settings,
    roles: ['HR', 'ADMIN'],
  },
  {
    section: 'Hệ thống',
    label: 'API',
    to: '/admin/api',
    icon: Terminal,
    roles: ['ADMIN'],
  },
]

/** Nút "Tạo mới" trong AdminHeader */
export const ADMIN_QUICK_CREATE = { label: 'Tạo mới', to: '/admin/events/new', icon: Plus }
