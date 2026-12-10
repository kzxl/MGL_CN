import { Menu, Plus } from 'lucide-react'
import { Link, useLocation } from 'react-router-dom'

import { useAuth } from '@/features/auth/AuthContext'
import { ADMIN_QUICK_CREATE } from '@/lib/navigation'

export interface AdminHeaderProps {
  /** Gọi khi bấm nút menu (chỉ hiện trên tablet) */
  onToggleSidebar: () => void
}

function getBreadcrumb(pathname: string): { label: string; parentLabel?: string; parentTo?: string } {
  const path = pathname.replace(/\/+$/, '')
  if (path === '/admin') {
    return { label: 'Tổng quan' }
  }
  if (path === '/admin/events') {
    return { label: 'Sự kiện' }
  }
  if (path === '/admin/events/new') {
    return { label: 'Tạo sự kiện mới', parentLabel: 'Sự kiện', parentTo: '/admin/events' }
  }
  if (path.startsWith('/admin/events/')) {
    return { label: 'Chi tiết sự kiện', parentLabel: 'Sự kiện', parentTo: '/admin/events' }
  }
  if (path === '/admin/checkin') {
    return { label: 'Quầy check-in' }
  }
  if (path === '/admin/clubs') {
    return { label: 'Câu lạc bộ' }
  }
  if (path.includes('/clubs/') && path.endsWith('/edit')) {
    return { label: 'Chỉnh sửa CLB', parentLabel: 'Câu lạc bộ', parentTo: '/admin/clubs' }
  }
  if (path === '/admin/approvals') {
    return { label: 'Phê duyệt' }
  }
  if (path === '/admin/club-stats') {
    return { label: 'Thống kê CLB' }
  }
  if (path === '/admin/reports') {
    return { label: 'Báo cáo & Thống kê' }
  }
  if (path === '/admin/members') {
    return { label: 'Thành viên' }
  }
  if (path === '/admin/navigation') {
    return { label: 'Menu & Điều hướng' }
  }
  if (path === '/admin/iso-docs') {
    return { label: 'Tài liệu & ISO 27001' }
  }
  if (path === '/admin/settings') {
    return { label: 'Cài đặt hệ thống' }
  }
  if (path.startsWith('/admin/mhc')) {
    return { label: 'Hội đồng MHC' }
  }
  if (path === '/admin/api') {
    return { label: 'API Console' }
  }
  return { label: 'Tổng quan' }
}

/**
 * Header cho shell admin.
 * - Tablet: nút menu thu gọn sidebar.
 * - Desktop: breadcrumb động theo route, tìm kiếm, tạo mới.
 */
export function AdminHeader({ onToggleSidebar }: AdminHeaderProps) {
  const { user } = useAuth()
  const location = useLocation()
  const breadcrumb = getBreadcrumb(location.pathname)
  const canQuickCreate = user?.roles.some((role) => role === 'HR' || role === 'ADMIN') ?? false

  return (
    <header className="sticky top-0 z-30 flex h-16 items-center border-b border-border/60 bg-surface/90 px-4 backdrop-blur-lg shadow-sticky-navigation sm:px-5 lg:px-7">
      <div className="mx-auto flex w-full max-w-[1680px] items-center gap-3">
        <button
        type="button"
        aria-label="Mở menu điều hướng"
        onClick={onToggleSidebar}
        className="inline-flex size-11 items-center justify-center rounded-sm text-navy transition-colors hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:hidden"
      >
        <Menu aria-hidden="true" className="size-5" />
      </button>

      <nav
        aria-label="Đường dẫn"
        className="hidden items-center gap-2 text-sm text-text-muted md:flex"
      >
        <Link to="/admin" className="transition-colors hover:text-text">
          Quản trị
        </Link>
        <span aria-hidden="true">›</span>
        {breadcrumb.parentLabel && breadcrumb.parentTo && (
          <>
            <Link to={breadcrumb.parentTo} className="transition-colors hover:text-text">
              {breadcrumb.parentLabel}
            </Link>
            <span aria-hidden="true">›</span>
          </>
        )}
        <span className="font-semibold text-text">{breadcrumb.label}</span>
      </nav>

      <div className="ml-auto flex items-center gap-2">
        {canQuickCreate && (
          <Link
            to={ADMIN_QUICK_CREATE.to}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-sm font-semibold text-white transition-colors hover:bg-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Plus aria-hidden="true" className="size-4" />
            {ADMIN_QUICK_CREATE.label}
          </Link>
        )}
      </div>
      </div>
    </header>
  )
}
