import { lazy, Suspense } from 'react'
import { Route, Routes } from 'react-router-dom'

import { AdminLayout } from '@/components/layout/AdminLayout'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { EmployeeLayout } from '@/components/layout/EmployeeLayout'
import { RequireAuth } from '@/features/auth/RequireAuth'
import { RequireOnboarding } from '@/features/auth/RequireOnboarding'
import { RequireRole } from '@/features/auth/RequireRole'
import { CenteredSpinner } from '@/components/ui/CenteredSpinner'
import { LoginPage } from '@/features/auth/LoginPage'
import { OnboardingPage } from '@/features/auth/OnboardingPage'
import { NotFoundPage } from '@/pages/NotFoundPage'

/**
 * Events được code-split: mock dataset lớn và các trang sự kiện
 * chỉ tải khi người dùng vào /events/* — giữ main chunk dưới 500 kB.
 * Route truy cập trực tiếp sau reload vẫn hoạt động qua dynamic import.
 */
const EventDiscoveryPage = lazy(() =>
  import('@/features/events/EventDiscoveryPage').then((m) => ({ default: m.EventDiscoveryPage })),
)
const EventDetailPage = lazy(() =>
  import('@/features/events/EventDetailPage').then((m) => ({ default: m.EventDetailPage })),
)

/* Tickets được code-split — không tải cùng main entry. */
const MyTicketsPage = lazy(() =>
  import('@/features/tickets/MyTicketsPage').then((m) => ({ default: m.MyTicketsPage })),
)
const TicketDetailPage = lazy(() =>
  import('@/features/tickets/TicketDetailPage').then((m) => ({ default: m.TicketDetailPage })),
)

const CommunityPage = lazy(() =>
  import('@/features/community/CommunityPage').then((m) => ({ default: m.CommunityPage })),
)
const ClubDiscoveryPage = lazy(() =>
  import('@/features/clubs/ClubDiscoveryPage').then((m) => ({ default: m.ClubDiscoveryPage })),
)
const ClubDetailPage = lazy(() =>
  import('@/features/clubs/ClubDetailPage').then((m) => ({ default: m.ClubDetailPage })),
)
const ClubProposalPage = lazy(() =>
  import('@/features/clubs/ClubProposalPage').then((m) => ({ default: m.ClubProposalPage })),
)
const ProfilePage = lazy(() =>
  import('@/features/profile/ProfilePage').then((m) => ({ default: m.ProfilePage })),
)
const NotificationsPage = lazy(() =>
  import('@/features/notifications/NotificationsPage').then((m) => ({
    default: m.NotificationsPage,
  })),
)
const SearchPage = lazy(() =>
  import('@/features/search/SearchPage').then((m) => ({ default: m.SearchPage })),
)
const EmployeeHomePage = lazy(() =>
  import('@/features/home/EmployeeHomePage').then((m) => ({ default: m.EmployeeHomePage })),
)
const CalendarPage = lazy(() =>
  import('@/features/calendar/CalendarPage').then((m) => ({ default: m.CalendarPage })),
)
const AdminDashboardPage = lazy(() =>
  import('@/features/admin/AdminDashboardPage').then((m) => ({ default: m.AdminDashboardPage })),
)
const AdminEventsPage = lazy(() =>
  import('@/features/admin/AdminEventsPage').then((m) => ({ default: m.AdminEventsPage })),
)
const AdminCheckinPage = lazy(() =>
  import('@/features/admin/AdminCheckinPage').then((m) => ({ default: m.AdminCheckinPage })),
)
const AdminEventFormPage = lazy(() =>
  import('@/features/admin/AdminEventFormPage').then((m) => ({ default: m.AdminEventFormPage })),
)
const AdminClubsPage = lazy(() =>
  import('@/features/admin/AdminClubsPage').then((m) => ({ default: m.AdminClubsPage })),
)
const AdminApprovalsPage = lazy(() =>
  import('@/features/admin/AdminApprovalsPage').then((m) => ({ default: m.AdminApprovalsPage })),
)
const AdminReportsPage = lazy(() =>
  import('@/features/admin/AdminReportsPage').then((m) => ({ default: m.AdminReportsPage })),
)
const AdminMembersPage = lazy(() =>
  import('@/features/admin/AdminMembersPage').then((m) => ({ default: m.AdminMembersPage })),
)
const AdminSettingsPage = lazy(() =>
  import('@/features/admin/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage })),
)

/** Fallback accessible cho các route lazy. */
function RouteLoading() {
  return <CenteredSpinner label="Đang tải trang sự kiện…" />
}

/**
 * DevUiPage chỉ tồn tại khi DEV === true.
 * Production build: `import.meta.env.DEV` được thay bằng `false` → biểu thức
 * được dọn sạch (dead-code elimination) → route không đăng ký và
 * dynamic import không tạo chunk cho trang QA trong entry bundle.
 */
const DevUiPage =
  import.meta.env.DEV === true
    ? lazy(() => import('@/pages/DevUiPage').then((m) => ({ default: m.DevUiPage })))
    : null

/**
 * Route tree:
 * - Public: /login, /dev/ui, *
 * - Yêu cầu đăng nhập: /onboarding
 * - Employee (đăng nhập + hoàn tất onboarding): mọi route nhân viên
 * - Admin (vai trò HR/ADMIN): /admin/* — user EMPLOYEE thấy trang từ chối
 */
export function AppRoutes() {
  return (
    <Routes>
      {/* ===== Public: đăng nhập + onboarding ===== */}
      <Route element={<AuthLayout />}>
        <Route path="/login" element={<LoginPage />} />
        <Route
          path="/onboarding"
          element={
            <RequireAuth>
              <OnboardingPage />
            </RequireAuth>
          }
        />
      </Route>

      {/* ===== Employee: đăng nhập + đã onboarding ===== */}
      <Route
        element={
          <RequireAuth>
            <RequireOnboarding>
              <EmployeeLayout />
            </RequireOnboarding>
          </RequireAuth>
        }
      >
        <Route
          path="/"
          element={
            <Suspense fallback={<CenteredSpinner label="Đang tải trang chủ…" />}>
              <EmployeeHomePage />
            </Suspense>
          }
        />
        <Route
          path="/events"
          element={
            <Suspense fallback={<RouteLoading />}>
              <EventDiscoveryPage />
            </Suspense>
          }
        />
        <Route
          path="/events/:eventId"
          element={
            <Suspense fallback={<RouteLoading />}>
              <EventDetailPage />
            </Suspense>
          }
        />
        <Route
          path="/clubs"
          element={
            <Suspense fallback={<CenteredSpinner label="Đang tải câu lạc bộ…" />}>
              <ClubDiscoveryPage />
            </Suspense>
          }
        />
        <Route
          path="/clubs/propose"
          element={
            <Suspense fallback={<CenteredSpinner label="Đang tải biểu mẫu đề xuất…" />}>
              <ClubProposalPage />
            </Suspense>
          }
        />
        <Route
          path="/clubs/:clubId"
          element={
            <Suspense fallback={<CenteredSpinner label="Đang tải chi tiết câu lạc bộ…" />}>
              <ClubDetailPage />
            </Suspense>
          }
        />
        <Route
          path="/calendar"
          element={
            <Suspense fallback={<CenteredSpinner label="Đang tải lịch…" />}>
              <CalendarPage />
            </Suspense>
          }
        />
        <Route
          path="/community"
          element={
            <Suspense fallback={<CenteredSpinner label="Đang tải cộng đồng…" />}>
              <CommunityPage />
            </Suspense>
          }
        />
        <Route
          path="/profile"
          element={
            <Suspense fallback={<CenteredSpinner label="Đang tải hồ sơ…" />}>
              <ProfilePage />
            </Suspense>
          }
        />
        <Route
          path="/notifications"
          element={
            <Suspense fallback={<CenteredSpinner label="Đang tải thông báo…" />}>
              <NotificationsPage />
            </Suspense>
          }
        />
        <Route
          path="/search"
          element={
            <Suspense fallback={<CenteredSpinner label="Đang tải tìm kiếm…" />}>
              <SearchPage />
            </Suspense>
          }
        />
        <Route
          path="/my-tickets"
          element={
            <Suspense fallback={<CenteredSpinner label="Đang tải vé của tôi…" />}>
              <MyTicketsPage />
            </Suspense>
          }
        />
        <Route
          path="/my-tickets/:ticketId"
          element={
            <Suspense fallback={<CenteredSpinner label="Đang tải chi tiết vé…" />}>
              <TicketDetailPage />
            </Suspense>
          }
        />
      </Route>

      {/* ===== Admin: vai trò HR hoặc ADMIN ===== */}
      <Route
        path="/admin"
        element={
          <RequireRole roles={['HR', 'ADMIN']}>
            <AdminLayout />
          </RequireRole>
        }
      >
        <Route
          index
          element={
            <Suspense fallback={<CenteredSpinner label="Đang tải tổng quan…" />}>
              <AdminDashboardPage />
            </Suspense>
          }
        />
        <Route
          path="events"
          element={
            <Suspense fallback={<CenteredSpinner />}>
              <AdminEventsPage />
            </Suspense>
          }
        />
        <Route
          path="events/new"
          element={
            <Suspense fallback={<CenteredSpinner />}>
              <AdminEventFormPage />
            </Suspense>
          }
        />
        <Route
          path="checkin"
          element={
            <Suspense fallback={<CenteredSpinner label="Đang tải quầy check-in…" />}>
              <AdminCheckinPage />
            </Suspense>
          }
        />
        <Route
          path="clubs"
          element={
            <Suspense fallback={<CenteredSpinner />}>
              <AdminClubsPage />
            </Suspense>
          }
        />
        <Route
          path="approvals"
          element={
            <Suspense fallback={<CenteredSpinner />}>
              <AdminApprovalsPage />
            </Suspense>
          }
        />
        <Route
          path="reports"
          element={
            <Suspense fallback={<CenteredSpinner />}>
              <AdminReportsPage />
            </Suspense>
          }
        />
        <Route
          path="members"
          element={
            <Suspense fallback={<CenteredSpinner />}>
              <AdminMembersPage />
            </Suspense>
          }
        />
        <Route
          path="settings"
          element={
            <Suspense fallback={<CenteredSpinner />}>
              <AdminSettingsPage />
            </Suspense>
          }
        />
      </Route>

      {/* ===== Dev-only: Design system QA — KHÔNG được đăng ký trong production ===== */}
      {import.meta.env.DEV === true && DevUiPage && (
        <Route
          path="/dev/ui"
          element={
            <Suspense fallback={<CenteredSpinner />}>
              <DevUiPage />
            </Suspense>
          }
        />
      )}

      {/* ===== Not found ===== */}
      <Route path="*" element={<NotFoundPage />} />
    </Routes>
  )
}
