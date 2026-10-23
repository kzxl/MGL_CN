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
  ClipboardCheck,
  BarChart3,
  Settings,
  HeartHandshake,
  CalendarPlus,
  Plus,
  type LucideIcon,
} from 'lucide-react'

export interface NavItem {
  label: string
  to: string
  icon: LucideIcon
  /** Route khớp chính xác (dùng cho "/" tránh match tất cả) */
  end?: boolean
}

/** Bottom navigation mobile — khớp thiết kế mobile trong UI_UX */
export const EMPLOYEE_BOTTOM_NAV: NavItem[] = [
  { label: 'Trang chủ', to: '/', icon: Home, end: true },
  { label: 'Khám phá', to: '/events', icon: Compass },
  { label: 'Lịch', to: '/calendar', icon: Calendar },
  { label: 'Cộng đồng', to: '/community', icon: Users },
  { label: 'Cá nhân', to: '/profile', icon: User },
]

/** Sidebar navigation employee trên desktop */
export const EMPLOYEE_SIDEBAR_NAV: NavItem[] = [
  { label: 'Trang chủ', to: '/', icon: Home, end: true },
  { label: 'Sự kiện', to: '/events', icon: Calendar },
  { label: 'Câu lạc bộ', to: '/clubs', icon: Users },
  { label: 'Lịch của tôi', to: '/calendar', icon: Calendar },
  { label: 'Cộng đồng', to: '/community', icon: HeartHandshake },
  { label: 'Thông báo', to: '/notifications', icon: Bell },
  { label: 'Tìm kiếm', to: '/search', icon: Search },
  { label: 'Vé của tôi', to: '/my-tickets', icon: Ticket },
  { label: 'Hồ sơ', to: '/profile', icon: User, end: true },
]

/** Sidebar navigation admin */
export const ADMIN_SIDEBAR_NAV: NavItem[] = [
  { label: 'Tổng quan', to: '/admin', icon: LayoutDashboard, end: true },
  { label: 'Sự kiện', to: '/admin/events', icon: CalendarPlus },
  { label: 'Check-in', to: '/admin/checkin', icon: QrCode },
  { label: 'Câu lạc bộ', to: '/admin/clubs', icon: Users },
  { label: 'Phê duyệt', to: '/admin/approvals', icon: ClipboardCheck },
  { label: 'Báo cáo', to: '/admin/reports', icon: BarChart3 },
  { label: 'Thành viên', to: '/admin/members', icon: Users },
  { label: 'Cài đặt', to: '/admin/settings', icon: Settings },
]

/** Nút "Tạo mới" trong AdminHeader */
export const ADMIN_QUICK_CREATE = { label: 'Tạo mới', to: '/admin/events/new', icon: Plus }
