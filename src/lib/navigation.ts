import {
  Bell,
  Calendar,
  Compass,
  Home,
  LayoutDashboard,
  Search,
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

/** Sidebar navigation employee trên desktop */
export const EMPLOYEE_SIDEBAR_NAV: NavItem[] = [
  { key: 'home', label: 'Trang chủ', to: '/', icon: Home, end: true },
  { key: 'search', label: 'Tìm kiếm', to: '/search', icon: Search },
  { key: 'events', label: 'Sự kiện', to: '/events', icon: Calendar },
  { key: 'tournaments', label: 'Giải đấu', to: '/tournaments', icon: Trophy },
  { key: 'clubs', label: 'Câu lạc bộ', to: '/clubs', icon: Users },
  { key: 'club-stats', label: 'Thống kê CLB', to: '/club-stats', icon: Activity },
  { key: 'community', label: 'Cộng đồng', to: '/community', icon: HeartHandshake },
  { key: 'chat', label: 'MLG Chat', to: '/chat', icon: MessageSquare, dividerAfter: true },
  { key: 'calendar', label: 'Lịch của tôi', to: '/calendar', icon: Calendar },
  { key: 'tickets', label: 'Vé của tôi', to: '/my-tickets', icon: Ticket },
  {
    key: 'my-club',
    label: 'Quản lý CLB của tôi',
    to: '/my-club',
    icon: ClipboardCheck,
    roles: ['CLUB_LEADER'],
  },
  { key: 'mhc', label: 'Hội MHC', to: '/mhc', icon: HeartPulse, dividerAfter: true },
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
  { key: 'notifications', label: 'Thông báo', to: '/notifications', icon: Bell },
  { key: 'profile', label: 'Hồ sơ', to: '/profile', icon: User, end: true },
]

/** Sidebar navigation admin */
export const ADMIN_SIDEBAR_NAV: NavItem[] = [
  {
    label: 'Tổng quan',
    to: '/admin',
    icon: LayoutDashboard,
    end: true,
    roles: ['HR', 'ADMIN'],
  },
  { label: 'Sự kiện', to: '/admin/events', icon: CalendarPlus, roles: ['HR', 'ADMIN'] },
  { label: 'Check-in', to: '/admin/checkin', icon: QrCode, roles: ['HR', 'ADMIN'] },
  { label: 'Câu lạc bộ', to: '/admin/clubs', icon: Users, roles: ['HR', 'ADMIN'] },
  {
    label: 'Thống kê CLB',
    to: '/admin/club-stats',
    icon: Activity,
    roles: ['HR', 'ADMIN'],
  },
  {
    label: 'Hội MHC',
    to: '/admin/mhc',
    icon: HeartPulse,
    roles: ['HR', 'ADMIN', 'MHC_MANAGER'],
  },
  {
    label: 'Phê duyệt',
    to: '/admin/approvals',
    icon: ClipboardCheck,
    roles: ['HR', 'ADMIN'],
  },
  { label: 'Báo cáo', to: '/admin/reports', icon: BarChart3, roles: ['HR', 'ADMIN'] },
  { label: 'Thành viên', to: '/admin/members', icon: Users, roles: ['HR', 'ADMIN'] },
  { label: 'Danh mục', to: '/admin/navigation', icon: ListTree, roles: ['HR', 'ADMIN'] },
  { label: 'Tài liệu & ISO', to: '/admin/iso-docs', icon: FileCheck2, roles: ['HR', 'ADMIN'] },
  { label: 'Cài đặt', to: '/admin/settings', icon: Settings, roles: ['HR', 'ADMIN'] },
  { label: 'API', to: '/admin/api', icon: Terminal, roles: ['ADMIN'] },
]

/** Nút "Tạo mới" trong AdminHeader */
export const ADMIN_QUICK_CREATE = { label: 'Tạo mới', to: '/admin/events/new', icon: Plus }
