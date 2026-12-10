import { Fragment } from 'react'
import { LogOut, PanelLeftClose, X } from 'lucide-react'
import { NavLink, useNavigate } from 'react-router-dom'

import { AppLogo } from '@/components/layout/AppLogo'
import { useAuth } from '@/features/auth/AuthContext'
import { useEmployeeSidebarItems } from '@/features/navigation/navigation-config'
import { isApiMode } from '@/lib/api-client'
import { cn } from '@/lib/cn'
import type { NavItem } from '@/lib/navigation'

export interface EmployeeSidebarProps {
  /** Drawer mobile đang mở. */
  mobileOpen?: boolean
  /** Sidebar desktop đang hiển thị. */
  desktopOpen?: boolean
  onCloseMobile?: () => void
  /** Ẩn sidebar desktop từ nút icon ở đầu sidebar. */
  onToggleDesktop?: () => void
  /** Mở panel thông báo thay vì điều hướng sang trang riêng. */
  onOpenNotifications?: () => void
  unreadCount?: number
  className?: string
}

function SidebarItem({
  item,
  onNavigate,
  onOpenNotifications,
  unreadCount = 0,
}: {
  item: NavItem
  onNavigate?: () => void
  onOpenNotifications?: () => void
  unreadCount?: number
}) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={(event) => {
        if (item.key === 'notifications' && onOpenNotifications) {
          event.preventDefault()
          onOpenNotifications()
        }
        onNavigate?.()
      }}
      className={({ isActive }) =>
        cn(
          'flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-semibold transition-colors',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
          isActive
            ? 'bg-primary/10 text-primary-strong'
            : 'text-text-muted hover:bg-background hover:text-text',
        )
      }
    >
      {({ isActive }) => (
        <>
          <Icon aria-hidden="true" className="size-5 shrink-0" />
          <span>{item.label}</span>
          {(item.key === 'notifications' ? unreadCount > 0 : isActive) && (
            <span aria-hidden="true" className="ml-auto size-1.5 rounded-full bg-primary" />
          )}
        </>
      )}
    </NavLink>
  )
}

/**
 * Sidebar cho shell nhân viên.
 * - Mobile: drawer trượt, đóng bằng backdrop hoặc nút X.
 * - Desktop: cố định, có thể ẩn/hiện từ header; trạng thái do EmployeeLayout quản lý.
 */
export function EmployeeSidebar({
  mobileOpen = false,
  desktopOpen = true,
  onCloseMobile,
  onToggleDesktop,
  onOpenNotifications,
  unreadCount = 0,
  className,
}: EmployeeSidebarProps) {
  const { logout } = useAuth()
  const navigate = useNavigate()
  const items = useEmployeeSidebarItems()
  const chatVisible = items.some((item) => item.key === 'chat')

  const handleLogout = () => {
    logout()
    void navigate('/login', { replace: true })
  }

  return (
    <>
      {mobileOpen && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-overlay lg:hidden"
          onClick={onCloseMobile}
        />
      )}
      <aside
        id="employee-sidebar"
        aria-label="Điều hướng nhân viên"
        className={cn(
          'fixed inset-y-0 left-0 z-50 w-64 flex-col border-r border-border bg-surface',
          mobileOpen ? 'max-lg:flex' : 'max-lg:hidden',
          desktopOpen ? 'lg:flex' : 'lg:hidden',
          'max-lg:shadow-overlay lg:z-40',
          className,
        )}
      >
        <div className="flex h-16 items-center justify-between border-b border-border/60 px-4">
          <AppLogo size="sm" />
          <button
            type="button"
            aria-label="Ẩn danh mục"
            title="Ẩn danh mục"
            aria-controls="employee-sidebar"
            aria-expanded="true"
            onClick={onToggleDesktop}
            className="hidden size-9 items-center justify-center rounded-sm text-text-muted transition-colors hover:bg-background hover:text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:inline-flex"
          >
            <PanelLeftClose aria-hidden="true" className="size-5" />
          </button>
          <button
            type="button"
            aria-label="Đóng danh mục"
            onClick={onCloseMobile}
            className="inline-flex size-10 items-center justify-center rounded-sm text-text-muted transition-colors hover:bg-background hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:hidden"
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        </div>
        <nav aria-label="Các mục chính" className="flex flex-1 flex-col gap-0.5 overflow-y-auto p-3">
          {items.map((item) => (
            <Fragment key={item.to}>
              <SidebarItem
                item={item}
                onNavigate={onCloseMobile}
                onOpenNotifications={onOpenNotifications}
                unreadCount={unreadCount}
              />
              {(item.dividerAfter || (item.key === 'community' && !chatVisible)) && (
                <div role="separator" className="my-1.5 border-t border-border/70" />
              )}
            </Fragment>
          ))}
        </nav>
        <div className="flex flex-col gap-2 border-t border-border/60 p-3">
          <button
            type="button"
            onClick={handleLogout}
            className={cn(
              'flex min-h-10 items-center gap-2.5 rounded-lg px-3 text-sm font-semibold text-error transition-colors',
              'hover:bg-error/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
            )}
          >
            <LogOut aria-hidden="true" className="size-4" />
            Đăng xuất
          </button>
          {!isApiMode() && <p className="px-2 text-xs text-text-muted">Dữ liệu mẫu năm 2026</p>}
        </div>
      </aside>
    </>
  )
}
