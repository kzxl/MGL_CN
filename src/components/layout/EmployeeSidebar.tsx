import { LogOut } from 'lucide-react'
import { NavLink, useNavigate } from 'react-router-dom'

import { AppLogo } from '@/components/layout/AppLogo'
import { useAuth } from '@/features/auth/AuthContext'
import { cn } from '@/lib/cn'
import { EMPLOYEE_SIDEBAR_NAV, type NavItem } from '@/lib/navigation'

export interface EmployeeSidebarProps {
  className?: string
}

function SidebarItem({ item }: { item: NavItem }) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.to}
      end={item.end}
      className={({ isActive }) =>
        cn(
          'flex min-h-11 items-center gap-3 rounded-sm px-3 text-sm font-semibold transition-colors',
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
          {isActive && (
            <span aria-hidden="true" className="ml-auto size-1.5 rounded-full bg-primary" />
          )}
        </>
      )}
    </NavLink>
  )
}

/**
 * Sidebar cho shell nhân viên trên desktop.
 * Ẩn trên mobile để nhường chỗ cho bottom navigation.
 */
export function EmployeeSidebar({ className }: EmployeeSidebarProps) {
  const { logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    void navigate('/login', { replace: true })
  }

  return (
    <aside
      aria-label="Điều hướng nhân viên"
      className={cn(
        'fixed inset-y-0 left-0 z-40 hidden w-64 flex-col border-r border-border bg-surface lg:flex',
        className,
      )}
    >
      <div className="flex h-16 items-center border-b border-border/60 px-5">
        <AppLogo size="sm" />
      </div>
      <nav aria-label="Các mục chính" className="flex flex-1 flex-col gap-1 overflow-y-auto p-3">
        {EMPLOYEE_SIDEBAR_NAV.map((item) => (
          <SidebarItem key={item.to} item={item} />
        ))}
      </nav>
      <div className="flex flex-col gap-2 border-t border-border/60 p-4">
        <button
          type="button"
          onClick={handleLogout}
          className={cn(
            'flex min-h-11 items-center gap-2 rounded-sm px-2 text-sm font-semibold text-error transition-colors',
            'hover:bg-error/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
          )}
        >
          <LogOut aria-hidden="true" className="size-4" />
          Đăng xuất
        </button>
        <p className="px-2 text-xs text-text-muted">Dữ liệu mẫu năm 2026</p>
      </div>
    </aside>
  )
}
