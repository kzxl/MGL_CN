import { Bell, LogOut, Menu, Search } from 'lucide-react'
import { Link, useNavigate } from 'react-router-dom'

import { AppLogo } from '@/components/layout/AppLogo'
import { Avatar } from '@/components/ui/Avatar'
import { LinkIconButton } from '@/components/ui/LinkIconButton'
import { useAuth } from '@/features/auth/AuthContext'
import { ChatLauncher } from '@/features/chat/ChatLauncher'

export interface EmployeeHeaderProps {
  sidebarOpen?: boolean
  onOpenSidebar?: () => void
  onOpenNotifications?: () => void
  unreadCount?: number
  showNotifications?: boolean
}

/**
 * Header cho shell nhân viên trên mobile.
 * - Luôn hiển thị trên mobile; ẩn trên desktop (đã có EmployeeDesktopHeader + sidebar).
 * - Nút menu mở drawer danh mục giống shell admin.
 * - Tên/avatar lấy từ AuthContext.
 * - Mỗi hành động là đúng một interactive element (không bọc button trong link).
 */
export function EmployeeHeader({
  sidebarOpen = false,
  onOpenSidebar,
  onOpenNotifications,
  unreadCount = 0,
  showNotifications = true,
}: EmployeeHeaderProps) {
  const { user, logout } = useAuth()
  const navigate = useNavigate()

  const handleLogout = () => {
    logout()
    void navigate('/login', { replace: true })
  }

  return (
    <header
      aria-label="Thanh công cụ mobile"
      className="sticky top-0 z-30 w-full border-b border-border/60 bg-surface/90 backdrop-blur-lg shadow-sticky-navigation lg:hidden"
    >
      <div className="flex h-14 items-center justify-between px-4">
        <div className="flex items-center gap-1">
          <button
            type="button"
            aria-label="Mở menu danh mục"
            aria-controls="employee-sidebar"
            aria-expanded={sidebarOpen}
            onClick={onOpenSidebar}
            className="inline-flex size-11 items-center justify-center rounded-full text-navy transition-colors hover:bg-navy/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Menu aria-hidden="true" className="size-5" />
          </button>
          <Link
            to="/"
            aria-label="Mỹ Lan Connect — Trang chủ"
            className="inline-flex size-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <AppLogo size="sm" showName={false} />
          </Link>
        </div>

        <nav aria-label="Hành động nhanh" className="flex items-center gap-1">
          <ChatLauncher className="max-[359px]:hidden" />
          <LinkIconButton
            to="/search"
            label="Tìm kiếm toàn cục"
            icon={<Search className="size-5" />}
          />
          {showNotifications && (
            <button
              type="button"
              aria-label={unreadCount > 0 ? `Thông báo, ${unreadCount} chưa đọc` : 'Thông báo'}
              title="Thông báo"
              aria-haspopup="dialog"
              onClick={onOpenNotifications}
              className="inline-flex size-11 items-center justify-center rounded-full text-navy transition-colors hover:bg-navy/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <span className="relative">
                <Bell aria-hidden="true" className="size-5" />
                {unreadCount > 0 && (
                  <span
                    aria-hidden="true"
                    className="absolute -right-0.5 -top-0.5 size-2 rounded-full bg-primary"
                  />
                )}
              </span>
            </button>
          )}
          <Link
            to="/profile"
            aria-label="Hồ sơ cá nhân"
            className="inline-flex size-11 items-center justify-center rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Avatar name={user?.fullName ?? 'Tài khoản'} src={user?.avatarUrl} size="sm" />
          </Link>
          <button
            type="button"
            aria-label="Đăng xuất"
            onClick={handleLogout}
            className="inline-flex size-11 items-center justify-center rounded-full text-navy transition-colors hover:bg-navy/5 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <LogOut aria-hidden="true" className="size-5" />
          </button>
        </nav>
      </div>
    </header>
  )
}
