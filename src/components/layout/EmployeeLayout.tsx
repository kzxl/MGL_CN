import { useState } from 'react'
import { PanelLeftOpen } from 'lucide-react'
import { Outlet } from 'react-router-dom'

import { EmployeeBottomNav } from '@/components/layout/EmployeeBottomNav'
import { AiAssistantWidget } from '@/features/ai/AiAssistantWidget'
import { EmployeeDesktopHeader } from '@/components/layout/EmployeeDesktopHeader'
import { EmployeeHeader } from '@/components/layout/EmployeeHeader'
import { EmployeeSidebar } from '@/components/layout/EmployeeSidebar'
import { PageContainer } from '@/components/layout/PageContainer'
import { SkipLink } from '@/components/layout/SkipLink'
import { useNotifications } from '@/features/engagement/engagement-query'
import { useEmployeeSidebarItems } from '@/features/navigation/navigation-config'
import { LiveAlertWatcher } from '@/features/notifications/LiveAlertWatcher'
import { NotificationPanel } from '@/features/notifications/NotificationPanel'
import { cn } from '@/lib/cn'

const DESKTOP_SIDEBAR_KEY = 'mylan-connect:sidebar:desktop:v1'

function readDesktopSidebarOpen(): boolean {
  try {
    return window.localStorage.getItem(DESKTOP_SIDEBAR_KEY) !== 'closed'
  } catch {
    return true
  }
}

/**
 * Shell nhân viên (chỉ render sau đăng nhập + onboarding).
 * - Mobile: header trên + bottom navigation; sidebar mở dạng drawer.
 * - Desktop: sidebar cố định, có thể ẩn/hiện; trạng thái được ghi nhớ.
 */
export function EmployeeLayout() {
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false)
  const [desktopSidebarOpen, setDesktopSidebarOpen] = useState(readDesktopSidebarOpen)
  const [notificationOpen, setNotificationOpen] = useState(false)
  const notifications = useNotifications()
  const unreadCount = notifications.data?.filter((item) => !item.read).length ?? 0
  const sidebarItems = useEmployeeSidebarItems()
  const showNotifications = sidebarItems.some((item) => item.key === 'notifications')

  const toggleDesktopSidebar = () => {
    setDesktopSidebarOpen((current) => {
      const next = !current
      try {
        window.localStorage.setItem(DESKTOP_SIDEBAR_KEY, next ? 'open' : 'closed')
      } catch {
        // localStorage không khả dụng — vẫn giữ trạng thái trong phiên hiện tại.
      }
      return next
    })
  }

  return (
    <div className="min-h-dvh bg-background">
      <LiveAlertWatcher />
      <SkipLink />
      <EmployeeSidebar
        mobileOpen={mobileSidebarOpen}
        desktopOpen={desktopSidebarOpen}
        onCloseMobile={() => setMobileSidebarOpen(false)}
        onToggleDesktop={toggleDesktopSidebar}
        onOpenNotifications={() => setNotificationOpen(true)}
        unreadCount={unreadCount}
      />
      {!desktopSidebarOpen && (
        <button
          type="button"
          aria-label="Mở danh mục"
          title="Mở danh mục"
          aria-controls="employee-sidebar"
          aria-expanded="false"
          onClick={toggleDesktopSidebar}
          className="fixed left-0 top-20 z-40 hidden h-12 w-9 items-center justify-center rounded-r-lg border border-l-0 border-border bg-surface text-navy shadow-card transition-colors hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary lg:inline-flex"
        >
          <PanelLeftOpen aria-hidden="true" className="size-5" />
        </button>
      )}
      <div
        className={cn(
          'flex min-h-dvh flex-col transition-[padding] duration-200',
          desktopSidebarOpen ? 'lg:pl-64' : 'lg:pl-0',
        )}
      >
        <EmployeeHeader
          sidebarOpen={mobileSidebarOpen}
          onOpenSidebar={() => setMobileSidebarOpen(true)}
          onOpenNotifications={() => setNotificationOpen(true)}
          unreadCount={unreadCount}
          showNotifications={showNotifications}
        />
        <EmployeeDesktopHeader
          onOpenNotifications={() => setNotificationOpen(true)}
          unreadCount={unreadCount}
          showNotifications={showNotifications}
        />
        <div className="flex-1 pb-28 lg:pb-8">
          <PageContainer>
            <Outlet />
          </PageContainer>
        </div>
        <EmployeeBottomNav />
      </div>
      <NotificationPanel open={notificationOpen} onOpenChange={setNotificationOpen} />
      <AiAssistantWidget />
    </div>
  )
}
