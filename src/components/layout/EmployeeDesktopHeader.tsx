import { useEffect, useRef, useState } from 'react'
import { Bell, LogOut, Search, UserRound } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { Avatar } from '@/components/ui/Avatar'
import { useAuth } from '@/features/auth/AuthContext'
import { ChatLauncher } from '@/features/chat/ChatLauncher'
import { cn } from '@/lib/cn'

export interface EmployeeDesktopHeaderProps {
  onOpenNotifications?: () => void
  unreadCount?: number
  showNotifications?: boolean
}

/**
 * Top header cho shell nhân viên trên desktop (lg+).
 * - Search là link điều hướng tới /search (một interactive element).
 * - Notification link + unread indicator.
 * - Profile summary mở menu đơn giản gồm Đăng xuất.
 * - Dữ liệu lấy từ AuthContext, không hard-code.
 */
export function EmployeeDesktopHeader({
  onOpenNotifications,
  unreadCount = 0,
  showNotifications = true,
}: EmployeeDesktopHeaderProps) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()
  const [menuOpen, setMenuOpen] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  // Đóng menu khi click ngoài
  useEffect(() => {
    if (!menuOpen) return
    const handleClick = (event: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(event.target as Node)) {
        setMenuOpen(false)
      }
    }
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setMenuOpen(false)
    }
    document.addEventListener('mousedown', handleClick)
    document.addEventListener('keydown', handleEscape)
    return () => {
      document.removeEventListener('mousedown', handleClick)
      document.removeEventListener('keydown', handleEscape)
    }
  }, [menuOpen])

  if (!user) return null

  const handleLogout = () => {
    logout()
    void navigate('/login', { replace: true })
  }

  return (
    <header
      aria-label="Thanh công cụ desktop"
      className="sticky top-0 z-30 hidden h-16 shrink-0 items-center gap-4 border-b border-border/60 bg-surface/90 px-6 backdrop-blur-lg shadow-sticky-navigation lg:flex"
    >
      {/* Search — link điều hướng, không lồng interactive element */}
      <Link
        to="/search"
        aria-label="Tìm kiếm toàn cục"
        className="flex h-10 w-full max-w-md items-center gap-2 rounded-sm border border-border bg-surface px-3 text-sm text-text-muted transition-colors hover:border-navy/40 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        <Search aria-hidden="true" className="size-4 shrink-0" />
        <span className="truncate">Tìm kiếm sự kiện, câu lạc bộ, đồng nghiệp…</span>
      </Link>

      <div className="ml-auto flex items-center gap-2">
        <ChatLauncher />

        {/* Notification — mở panel bên phải (chỉ hiện khi mục Thông báo được bật) */}
        {showNotifications && (
          <button
            type="button"
            aria-label={unreadCount > 0 ? `Thông báo, ${unreadCount} chưa đọc` : 'Thông báo'}
            title="Thông báo"
            aria-haspopup="dialog"
            onClick={onOpenNotifications}
            className="relative inline-flex size-11 items-center justify-center rounded-full text-navy transition-colors hover:bg-navy/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Bell aria-hidden="true" className="size-5" />
            {unreadCount > 0 && (
              <span
                aria-hidden="true"
                className="pointer-events-none absolute right-1.5 top-1.5 size-2.5 rounded-full border-2 border-surface bg-primary"
              />
            )}
          </button>
        )}

        {/* Profile summary + menu đăng xuất */}
        <div ref={menuRef} className="relative">
          <button
            type="button"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            aria-label="Menu tài khoản cá nhân"
            onClick={() => setMenuOpen((open) => !open)}
            className={cn(
              'flex h-11 items-center gap-2.5 rounded-full pl-1 pr-3 transition-colors hover:bg-background',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
              menuOpen && 'bg-background',
            )}
          >
            <Avatar name={user.fullName} src={user.avatarUrl} size="sm" />
            <span className="flex flex-col items-start leading-tight">
              <span className="text-sm font-semibold text-text">{user.fullName}</span>
              <span className="text-[11px] text-text-muted">{user.jobTitle}</span>
            </span>
          </button>

          {menuOpen && (
            <div
              role="menu"
              aria-label="Tài khoản"
              className="absolute right-0 top-full z-40 mt-2 w-56 rounded-md border border-border bg-surface p-2 shadow-overlay"
            >
              <div className="border-b border-border px-2 pb-2 pt-1">
                <p className="truncate text-sm font-semibold text-text">{user.email}</p>
                <p className="truncate text-xs text-text-muted">{user.department}</p>
              </div>
              <Link
                to="/profile"
                role="menuitem"
                onClick={() => setMenuOpen(false)}
                className="mt-1 flex min-h-11 items-center gap-2 rounded-sm px-2 text-sm text-text hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <UserRound aria-hidden="true" className="size-4" />
                Hồ sơ cá nhân
              </Link>
              <button
                type="button"
                role="menuitem"
                onClick={handleLogout}
                className="flex min-h-11 w-full items-center gap-2 rounded-sm px-2 text-left text-sm text-error hover:bg-error/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <LogOut aria-hidden="true" className="size-4" />
                Đăng xuất
              </button>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
