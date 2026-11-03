import { Menu, Plus } from 'lucide-react'
import { Link } from 'react-router-dom'

import { useAuth } from '@/features/auth/AuthContext'
import { ADMIN_QUICK_CREATE } from '@/lib/navigation'

export interface AdminHeaderProps {
  /** Gọi khi bấm nút menu (chỉ hiện trên tablet) */
  onToggleSidebar: () => void
}

/**
 * Header cho shell admin.
 * - Tablet: nút menu thu gọn sidebar.
 * - Desktop: luôn có breadcrumb, tìm kiếm, tạo mới.
 */
export function AdminHeader({ onToggleSidebar }: AdminHeaderProps) {
  const { user } = useAuth()
  const canQuickCreate = user?.roles.some((role) => role === 'HR' || role === 'ADMIN') ?? false
  return (
    <header className="sticky top-0 z-30 flex h-16 items-center gap-3 border-b border-border/60 bg-surface/90 px-4 backdrop-blur-lg shadow-sticky-navigation md:px-6">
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
        <span>Quản trị</span>
        <span aria-hidden="true">›</span>
        <span className="font-semibold text-text">Tổng quan</span>
      </nav>

      <div className="ml-auto flex items-center gap-2">
        {canQuickCreate && (
          <Link
            to={ADMIN_QUICK_CREATE.to}
            className="inline-flex h-10 items-center gap-1.5 rounded-sm bg-primary px-3.5 text-sm font-semibold text-white transition-colors hover:bg-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Plus aria-hidden="true" className="size-4" />
            {ADMIN_QUICK_CREATE.label}
          </Link>
        )}
      </div>
    </header>
  )
}
