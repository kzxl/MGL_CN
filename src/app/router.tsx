import { lazy, Suspense } from 'react'
import { Navigate, Outlet, Route, Routes } from 'react-router-dom'

import { AdminLayout } from '@/components/layout/AdminLayout'
import { AuthLayout } from '@/components/layout/AuthLayout'
import { EmployeeLayout } from '@/components/layout/EmployeeLayout'
import { RequireAuth } from '@/features/auth/RequireAuth'
import { RequireOnboarding } from '@/features/auth/RequireOnboarding'
import { RequireRole } from '@/features/auth/RequireRole'
import { useAuth } from '@/features/auth/AuthContext'
import { RequireMhcAssignment } from '@/features/mhc/RequireMhcAssignment'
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
const EventCreatePage = lazy(() =>
  import('@/features/events/EventCreatePage').then((m) => ({ default: m.EventCreatePage })),
)
const TournamentListPage = lazy(() =>
  import('@/features/tournaments/TournamentListPage').then((m) => ({
    default: m.TournamentListPage,
  })),
)
const TournamentCreatePage = lazy(() =>
  import('@/features/tournaments/TournamentCreatePage').then((m) => ({
    default: m.TournamentCreatePage,
  })),
)
const TournamentDetailPage = lazy(() =>
  import('@/features/tournaments/TournamentDetailPage').then((m) => ({
    default: m.TournamentDetailPage,
  })),
)
const TournamentEditPage = lazy(() =>
  import('@/features/tournaments/TournamentEditPage').then((m) => ({
    default: m.TournamentEditPage,
  })),
)

/* Tickets được code-split — không tải cùng main entry. */
const MyTicketsPage = lazy(() =>
  import('@/features/tickets/MyTicketsPage').then((m) => ({ default: m.MyTicketsPage })),
)
const TicketDetailPage = lazy(() =>
  import('@/features/tickets/TicketDetailPage').then((m) => ({ default: m.TicketDetailPage })),
)

const ClubInvitePage = lazy(() =>
  import('@/features/clubs/ClubInvitePage').then((m) => ({ default: m.ClubInvitePage })),
)
const CommunityPage = lazy(() =>
  import('@/features/community/CommunityPage').then((m) => ({ default: m.CommunityPage })),
)
const ChatPage = lazy(() =>
  import('@/features/chat/ChatPage').then((m) => ({ default: m.ChatPage })),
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
const ClubActivityStatsPage = lazy(() =>
  import('@/features/clubs/ClubActivityStatsPage').then((m) => ({
    default: m.ClubActivityStatsPage,
  })),
)
const MyClubPage = lazy(() =>
  import('@/features/club-leader/MyClubPage').then((m) => ({ default: m.MyClubPage })),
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
const MhcPage = lazy(() => import('@/features/mhc/MhcPage').then((m) => ({ default: m.MhcPage })))
const MhcClubSelectionPage = lazy(() =>
  import('@/features/mhc/MhcClubSelectionPage').then((m) => ({
    default: m.MhcClubSelectionPage,
  })),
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
const AdminClubEditPage = lazy(() =>
  import('@/features/admin/AdminClubEditPage').then((m) => ({ default: m.AdminClubEditPage })),
)
const AdminApprovalsPage = lazy(() =>
  import('@/features/admin/AdminApprovalsPage').then((m) => ({ default: m.AdminApprovalsPage })),
)
const AdminReportsPage = lazy(() =>
  import('@/features/admin/AdminReportsPage').then((m) => ({ default: m.AdminReportsPage })),
)
const AdminMhcPage = lazy(() =>
  import('@/features/admin/AdminMhcPage').then((m) => ({ default: m.AdminMhcPage })),
)
const ApiConsolePage = lazy(() =>
  import('@/features/api-console/ApiConsolePage').then((m) => ({
    default: m.ApiConsolePage,
  })),
)
const RealApiTestPage = lazy(() =>
  import('@/features/real-api/RealApiTestPage').then((m) => ({
    default: m.RealApiTestPage,
  })),
)
const AdminMembersPage = lazy(() =>
  import('@/features/admin/AdminMembersPage').then((m) => ({ default: m.AdminMembersPage })),
)
const AdminSettingsPage = lazy(() =>
  import('@/features/admin/AdminSettingsPage').then((m) => ({ default: m.AdminSettingsPage })),
)
const AdminNavigationPage = lazy(() =>
  import('@/features/admin/AdminNavigationPage').then((m) => ({
    default: m.AdminNavigationPage,
  })),
)
const AdminIsoDocsPage = lazy(() =>
  import('@/features/admin/AdminIsoDocsPage').then((m) => ({
    default: m.AdminIsoDocsPage,
  })),
)

/** Fallback accessible cho các route lazy. */
function RouteLoading() {
  return <CenteredSpinner label="Đang tải trang sự kiện…" />
}

/** MHC_MANAGER thuần túy vào thẳng khu vực MHC thay vì dashboard HR. */
function AdminHome() {
  const { user } = useAuth()
  const canUseDashboard = user?.roles.some((role) => role === 'HR' || role === 'ADMIN') ?? false
  if (user && !canUseDashboard) return <Navigate to="/admin/mhc" replace />
  return <AdminDashboardPage />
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
        <Route
          path="/mhc/select-club"
          element={
            <RequireAuth>
              <RequireOnboarding>
                <Suspense fallback={<CenteredSpinner label="Đang tải lựa chọn CLB…" />}>
                  <MhcClubSelectionPage />
                </Suspense>
              </RequireOnboarding>
            </RequireAuth>
          }
        />
      </Route>

      {/* ===== Employee: đăng nhập + đã onboarding ===== */}
      <Route
        element={
          <RequireAuth>
            <RequireOnboarding>
              <RequireMhcAssignment>
                <EmployeeLayout />
              </RequireMhcAssignment>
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
          path="/events/new"
          element={
            <RequireRole roles={['HR', 'ADMIN']}>
              <Suspense fallback={<RouteLoading />}>
                <EventCreatePage />
              </Suspense>
            </RequireRole>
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
          path="/tournaments"
          element={
            <Suspense fallback={<RouteLoading />}>
              <TournamentListPage />
            </Suspense>
          }
        />
        <Route
          path="/tournaments/new"
          element={
            <RequireRole roles={['HR', 'ADMIN', 'CLUB_LEADER']}>
              <Suspense fallback={<RouteLoading />}>
                <TournamentCreatePage />
              </Suspense>
            </RequireRole>
          }
        />
        <Route
          path="/tournaments/:tournamentId/edit"
          element={
            <RequireRole roles={['HR', 'ADMIN', 'CLUB_LEADER']}>
              <Suspense fallback={<RouteLoading />}>
                <TournamentEditPage />
              </Suspense>
            </RequireRole>
          }
        />
        <Route
          path="/tournaments/:tournamentId"
          element={
            <Suspense fallback={<RouteLoading />}>
              <TournamentDetailPage />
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
          path="/clubs/invite/:code"
          element={
            <Suspense fallback={<CenteredSpinner label="Đang kiểm tra link mời CLB…" />}>
              <ClubInvitePage />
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
          path="/club-stats"
          element={
            <Suspense fallback={<CenteredSpinner label="Đang tải thống kê CLB…" />}>
              <ClubActivityStatsPage />
            </Suspense>
          }
        />
        <Route
          path="/my-club"
          element={
            <RequireRole roles={['CLUB_LEADER']}>
              <Suspense fallback={<CenteredSpinner label="Đang tải CLB của bạn…" />}>
                <MyClubPage />
              </Suspense>
            </RequireRole>
          }
        />
        <Route
          path="/mhc"
          element={
            <Suspense fallback={<CenteredSpinner label="Đang tải Hội MHC…" />}>
              <MhcPage />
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
          path="/chat"
          element={
            <Suspense fallback={<CenteredSpinner label="Đang tải MLG Chat…" />}>
              <ChatPage />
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
          path="/profile/:employeeId"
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
          <RequireRole roles={['HR', 'ADMIN', 'MHC_MANAGER']}>
            <AdminLayout />
          </RequireRole>
        }
      >
        <Route
          index
          element={
            <Suspense fallback={<CenteredSpinner label="Đang tải tổng quan…" />}>
              <AdminHome />
            </Suspense>
          }
        />
        <Route
          path="mhc"
          element={
            <Suspense fallback={<CenteredSpinner label="Đang tải quản lý Hội MHC…" />}>
              <AdminMhcPage />
            </Suspense>
          }
        />
        <Route
          element={
            <RequireRole roles={['HR', 'ADMIN']}>
              <Outlet />
            </RequireRole>
          }
        >
          <Route
            path="api"
            element={
              <RequireRole roles={['ADMIN']}>
                <Suspense fallback={<CenteredSpinner label="Đang tải API Console…" />}>
                  <ApiConsolePage />
                </Suspense>
              </RequireRole>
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
            path="clubs/:clubId/edit"
            element={
              <Suspense fallback={<CenteredSpinner />}>
                <AdminClubEditPage />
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
            path="club-stats"
            element={
              <Suspense fallback={<CenteredSpinner />}>
                <ClubActivityStatsPage />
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
            path="navigation"
            element={
              <Suspense fallback={<CenteredSpinner label="Đang tải quản lý danh mục…" />}>
                <AdminNavigationPage />
              </Suspense>
            }
          />
          <Route
            path="iso-docs"
            element={
              <Suspense fallback={<CenteredSpinner label="Đang tải tài liệu ISO/IEC 27001:2022…" />}>
                <AdminIsoDocsPage />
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
      </Route>

      {/* ===== Test API thật của MLG Chatbot — công cụ nội bộ dành cho ADMIN ===== */}
      <Route
        path="/real-api"
        element={
          <RequireRole roles={['ADMIN']}>
            <Suspense fallback={<CenteredSpinner label="Đang tải MLG API Test…" />}>
              <RealApiTestPage />
            </Suspense>
          </RequireRole>
        }
      />

      {/* ===== Dev-only: API Console — mở nhanh không cần đăng nhập ===== */}
      {import.meta.env.DEV === true && (
        <Route
          path="/dev/api"
          element={
            <Suspense fallback={<CenteredSpinner label="Đang tải API Console…" />}>
              <div className="min-h-dvh bg-background">
                <main className="mx-auto w-full max-w-[1440px] px-4 py-6 md:px-6">
                  <ApiConsolePage />
                </main>
              </div>
            </Suspense>
          }
        />
      )}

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
