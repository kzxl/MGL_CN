import { Outlet } from 'react-router-dom'

import { EmployeeBottomNav } from '@/components/layout/EmployeeBottomNav'
import { EmployeeDesktopHeader } from '@/components/layout/EmployeeDesktopHeader'
import { EmployeeHeader } from '@/components/layout/EmployeeHeader'
import { EmployeeSidebar } from '@/components/layout/EmployeeSidebar'
import { PageContainer } from '@/components/layout/PageContainer'
import { SkipLink } from '@/components/layout/SkipLink'

/**
 * Shell nhân viên (chỉ render sau đăng nhập + onboarding).
 * - Mobile: header trên + bottom navigation, ẩn sidebar.
 * - Desktop: sidebar cố định + top header, ẩn bottom nav.
 */
export function EmployeeLayout() {
  return (
    <div className="min-h-dvh bg-background">
      <SkipLink />
      <EmployeeSidebar />
      <div className="flex min-h-dvh flex-col lg:pl-64">
        <EmployeeHeader />
        <EmployeeDesktopHeader />
        <div className="flex-1 pb-24 lg:pb-8">
          <PageContainer>
            <Outlet />
          </PageContainer>
        </div>
        <EmployeeBottomNav />
      </div>
    </div>
  )
}
