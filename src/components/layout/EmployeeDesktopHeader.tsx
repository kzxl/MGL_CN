import { useEffect, useRef, useState } from 'react'
import { Bell, LogOut, Search, UserRound, X } from 'lucide-react'
import { Link, useLocation, useNavigate } from 'react-router-dom'

import { Avatar } from '@/components/ui/Avatar'
import { useAuth } from '@/features/auth/AuthContext'
import { ChatLauncher } from '@/features/chat/ChatLauncher'
import { useMyGamification } from '@/features/engagement/gamification-query'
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
  const gamificationQuery = useMyGamification(Boolean(user))
  const gamification = gamificationQuery.data
  const navigate = useNavigate()
  const location = useLocation()
  const [menuOpen, setMenuOpen] = useState(false)
  const [searchValue, setSearchValue] = useState(() => {
    const params = new URLSearchParams(location.search)
    return location.pathname === '/search' ? (params.get('q') ?? '') : ''
  })
  const menuRef = useRef<HTMLDivElement>(null)
  const searchInputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (location.pathname === '/search') {
      const params = new URLSearchParams(location.search)
      setSearchValue(params.get('q') ?? '')
    }
  }, [location.pathname, location.search])

  // Phím tắt Ctrl+K / Cmd+K để focus nhanh vào ô tìm kiếm trên header
  useEffect(() => {
    const handleShortcut = (event: KeyboardEvent) => {
      if ((event.ctrlKey || event.metaKey) && event.key.toLowerCase() === 'k') {
        event.preventDefault()
        searchInputRef.current?.focus()
        searchInputRef.current?.select()
      }
    }
    window.addEventListener('keydown', handleShortcut)
    return () => window.removeEventListener('keydown', handleShortcut)
  }, [])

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
      className="sticky top-0 z-30 hidden h-16 shrink-0 items-center border-b border-border/60 bg-surface/90 px-4 backdrop-blur-lg shadow-sticky-navigation sm:px-5 lg:flex lg:px-7"
    >
      <div className="mx-auto flex w-full max-w-[1680px] items-center gap-4">
        {/* Ô tìm kiếm toàn cục trực tiếp trên header (Enter để tìm, Ctrl+K để mở nhanh) */}
        <form
          role="search"
          aria-label="Tìm kiếm toàn cục"
          className="relative flex w-full max-w-md items-center"
          onSubmit={(event) => {
            event.preventDefault()
            const trimmed = searchValue.trim()
            void navigate(trimmed ? `/search?q=${encodeURIComponent(trimmed)}` : '/search')
          }}
        >
          <Search
            aria-hidden="true"
            className="pointer-events-none absolute left-3.5 size-4 text-text-muted"
          />
          <input
            ref={searchInputRef}
            type="search"
            value={searchValue}
            onChange={(event) => setSearchValue(event.target.value)}
            placeholder="Tìm sự kiện, câu lạc bộ, bài viết, đồng nghiệp…"
            aria-label="Tìm kiếm sự kiện, câu lạc bộ, bài viết, đồng nghiệp"
            className="h-10 w-full rounded-lg border border-border bg-background/70 pl-10 pr-16 text-sm text-navy outline-none transition-colors placeholder:text-text-muted hover:border-navy/35 focus:border-primary focus:bg-surface"
          />
          {searchValue ? (
            <button
              type="button"
              aria-label="Xóa từ khóa tìm kiếm"
              onClick={() => {
                setSearchValue('')
                searchInputRef.current?.focus()
              }}
              className="absolute right-2.5 inline-flex size-6 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-border/60 hover:text-navy"
            >
              <X aria-hidden="true" className="size-3.5" />
            </button>
          ) : (
            <kbd className="pointer-events-none absolute right-2.5 hidden rounded border border-border bg-surface px-1.5 py-0.5 font-mono text-[10px] font-semibold text-text-muted xl:inline-block">
              Ctrl K
            </kbd>
          )}
        </form>

        <div className="ml-auto flex items-center gap-2">
          {gamification && (
            <Link
              to="/profile?points=1"
              title={`${gamification.rank.emoji} Cấp ${gamification.rank.level} · ${gamification.rank.title} (${gamification.totalPoints} điểm · ${gamification.unlockedBadgeCount}/8 huy hiệu)${gamification.rank.nextLevelPoints ? ` — Còn ${gamification.rank.pointsToNext}đ lên cấp ${gamification.rank.level + 1}` : ''}`}
              className="hidden items-center gap-1.5 rounded-full border border-primary/25 bg-primary/8 px-3 py-1.5 text-xs font-bold text-navy transition-colors hover:border-primary/50 hover:bg-primary/15 xl:inline-flex"
            >
              <span aria-hidden="true">{gamification.rank.emoji}</span>
              <span>Cấp {gamification.rank.level}</span>
              <span className="text-border">·</span>
              <span className="text-primary-strong">{gamification.totalPoints}đ</span>
            </Link>
          )}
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
                {gamification && (
                  <Link
                    to="/profile?points=1"
                    onClick={() => setMenuOpen(false)}
                    className="mt-2 flex items-center justify-between rounded-md bg-primary/10 px-2.5 py-1.5 text-xs font-bold text-navy hover:bg-primary/15"
                  >
                    <span>
                      {gamification.rank.emoji} Cấp {gamification.rank.level} ·{' '}
                      {gamification.rank.title}
                    </span>
                    <span className="text-primary-strong">{gamification.totalPoints}đ</span>
                  </Link>
                )}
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
      </div>
    </header>
  )
}
