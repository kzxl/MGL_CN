import { useState } from 'react'
import { Outlet } from 'react-router-dom'

import { AdminHeader } from '@/components/layout/AdminHeader'
import { AdminSidebar } from '@/components/layout/AdminSidebar'
import { SkipLink } from '@/components/layout/SkipLink'
import { LiveAlertWatcher } from '@/features/notifications/LiveAlertWatcher'

/**
 * Shell quản trị.
 * - Desktop: sidebar cố định + header.
 * - Tablet: sidebar thu về overlay qua nút menu.
 */
export function AdminLayout() {
  const [sidebarOpen, setSidebarOpen] = useState(false)

  return (
    <div className="min-h-dvh bg-background">
      <LiveAlertWatcher />
      <SkipLink />
      <AdminSidebar open={sidebarOpen} onNavigate={() => setSidebarOpen(false)} />
      <div className="flex min-h-dvh flex-col lg:pl-64">
        <AdminHeader onToggleSidebar={() => setSidebarOpen((current) => !current)} />
        <div className="flex-1 px-4 py-6 md:px-6">
          <div
            className="mx-auto w-full max-w-[1280px] focus:outline-none"
            tabIndex={-1}
            id="main-content"
          >
            <Outlet />
          </div>
        </div>
      </div>
    </div>
  )
}
