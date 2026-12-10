import { Fragment } from 'react'
import { Link, NavLink } from 'react-router-dom'

import { AppLogo } from '@/components/layout/AppLogo'
import { useAuth } from '@/features/auth/AuthContext'
import { cn } from '@/lib/cn'
import { ADMIN_SIDEBAR_NAV, type NavItem } from '@/lib/navigation'

export interface AdminSidebarProps {
  /** true = tablet đang mở overlay; false = đóng */
  open: boolean
  onNavigate?: () => void
  className?: string
}

function SidebarItem({ item, onNavigate }: { item: NavItem; onNavigate?: () => void }) {
  const Icon = item.icon
  return (
    <NavLink
      to={item.to}
      end={item.end}
      onClick={onNavigate}
      className={({ isActive }) =>
        cn(
          'flex min-h-10 items-center gap-3 rounded-lg px-3 text-sm font-semibold transition-colors',
          'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
          isActive
            ? 'bg-primary text-white shadow-card'
            : 'text-text-muted hover:bg-background hover:text-text',
        )
      }
    >
      <Icon aria-hidden="true" className="size-5 shrink-0" />
      <span>{item.label}</span>
    </NavLink>
  )
}

/**
 * Sidebar cho shell admin.
 * - Desktop (lg+): static bên trái.
 * - Tablet (< lg): ẩn/hiện qua overlay đơn giản theo state `open`.
 */
export function AdminSidebar({ open, onNavigate, className }: AdminSidebarProps) {
  const { user } = useAuth()
  const items = ADMIN_SIDEBAR_NAV.filter(
    (item) => !item.roles || item.roles.some((role) => user?.roles.includes(role)),
  )
  return (
    <>
      {/* Backdrop trên tablet khi sidebar mở */}
      {open && (
        <div
          aria-hidden="true"
          className="fixed inset-0 z-40 bg-overlay lg:hidden"
          onClick={onNavigate}
        />
      )}
      <aside
        aria-label="Điều hướng quản trị"
        className={cn(
          'fixed inset-y-0 left-0 z-50 flex w-64 flex-col border-r border-border bg-surface transition-transform lg:translate-x-0',
          open ? 'translate-x-0' : '-translate-x-full',
          className,
        )}
      >
        <div className="flex h-16 items-center border-b border-border/60 px-4">
          <AppLogo size="sm" />
        </div>
        <div className="px-4 pb-1 pt-3">
          <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-bold uppercase tracking-wider text-primary-strong">
            Quản trị HR &amp; Văn hóa
          </span>
        </div>
        <nav
          aria-label="Các mục quản trị"
          className="flex flex-1 flex-col gap-0.5 overflow-y-auto px-3 pb-3 pt-1"
        >
          {items.map((item, idx) => {
            const prevSection = idx > 0 ? items[idx - 1]?.section : undefined
            const showSection = Boolean(item.section && item.section !== prevSection)
            return (
              <Fragment key={item.to}>
                {showSection && (
                  <p
                    className={cn(
                      'px-3 pb-1 text-[10px] font-bold uppercase tracking-wider text-text-muted/80',
                      idx === 0 ? 'pt-2' : 'mt-2.5 border-t border-border/60 pt-2.5',
                    )}
                  >
                    {item.section}
                  </p>
                )}
                <SidebarItem item={item} onNavigate={onNavigate} />
              </Fragment>
            )
          })}
        </nav>
        <div className="border-t border-border/60 p-3">
          <Link
            to="/"
            className="flex min-h-10 items-center justify-center gap-2 rounded-lg border border-border bg-background text-sm font-semibold text-navy transition-colors hover:bg-surface focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            Chuyển sang giao diện nhân viên
          </Link>
        </div>
      </aside>
    </>
  )
}
