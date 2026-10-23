import { Headset, ShieldCheck } from 'lucide-react'
import { Outlet } from 'react-router-dom'

import { AppLogo } from '@/components/layout/AppLogo'
import { SkipLink } from '@/components/layout/SkipLink'

/**
 * Shell cho các route công khai (đăng nhập) và onboarding.
 * - Không render EmployeeHeader/Sidebar/BottomNav.
 * - Container linh hoạt: mỗi trang tự quyết định maxWidth
 *   (login desktop 2 cột rộng, onboarding card hẹp hơn).
 * - Background cream theo design system.
 */
export function AuthLayout() {
  return (
    <div className="flex min-h-dvh flex-col bg-background">
      <SkipLink />
      <header className="sticky top-0 z-40 border-b border-border/60 bg-background/90 backdrop-blur-lg">
        <div className="flex h-16 w-full items-center justify-between gap-4 px-4 md:px-8">
          <AppLogo size="sm" />
          <div className="flex items-center gap-3">
            <span className="hidden items-center gap-1.5 rounded-full bg-teal/10 px-3 py-1 text-xs font-semibold text-teal sm:inline-flex">
              <ShieldCheck aria-hidden="true" className="size-3.5" />
              256-Bit SSL
            </span>
            <span className="hidden items-center gap-1.5 text-xs text-text-muted md:inline-flex">
              <Headset aria-hidden="true" className="size-3.5" />
              Hỗ trợ: <strong className="text-text">Ext: 8888</strong>
            </span>
          </div>
        </div>
      </header>
      <main id="main-content" tabIndex={-1} className="flex flex-1 flex-col focus:outline-none">
        <Outlet />
      </main>
    </div>
  )
}
