import {
  ArrowRight,
  CalendarDays,
  CalendarPlus,
  ChevronRight,
  Heart,
  HeartPulse,
  MapPin,
  MessageCircle,
  PenSquare,
  Trophy,
  UserPlus,
  Users,
} from 'lucide-react'
import { useEffect, useMemo, useState } from 'react'
import { Link } from 'react-router-dom'

import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { CenteredSpinner } from '@/components/ui/CenteredSpinner'
import { ErrorState } from '@/components/ui/ErrorState'
import { useAuth } from '@/features/auth/AuthContext'
import { useClubs } from '@/features/clubs/club-query'
import { useCommunityPosts } from '@/features/community/community-query'
import { computeEngagementPoints, engagementLevel } from '@/features/engagement/engagement-points'
import { useAppreciations } from '@/features/engagement/engagement-query'
import { GamificationLeaderboard } from '@/features/engagement/GamificationLeaderboard'
import { useMyGamification } from '@/features/engagement/gamification-query'
import { SendAppreciationDialog } from '@/features/engagement/SendAppreciationDialog'
import { useAllEvents } from '@/features/events/event-query'
import { formatFullDate, formatTimeRange } from '@/features/events/event-format'
import { useMyRegistrations } from '@/features/events/registration/registration-query'
import { isActiveStatus } from '@/features/events/registration/registration-types'
import { useMhcMe } from '@/features/mhc/mhc-query'
import { useTournaments } from '@/features/tournaments/tournament-query'
import { TOURNAMENT_STATUS_LABELS } from '@/features/tournaments/tournament-types'
import { cn } from '@/lib/cn'
import { formatTodayLong, greetingForTime } from '@/lib/date-format'

const CLOCK_REFRESH_MS = 30_000

function useLiveNow(): Date {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const refresh = () => setNow(new Date())
    const interval = window.setInterval(refresh, CLOCK_REFRESH_MS)
    const refreshWhenVisible = () => {
      if (document.visibilityState === 'visible') refresh()
    }
    document.addEventListener('visibilitychange', refreshWhenVisible)
    return () => {
      window.clearInterval(interval)
      document.removeEventListener('visibilitychange', refreshWhenVisible)
    }
  }, [])
  return now
}

function SectionTitle({ title, href, action }: { title: string; href: string; action: string }) {
  return (
    <div className="mb-4 flex items-center justify-between gap-4">
      <h2 className="text-xl font-bold text-navy">{title}</h2>
      <Link
        to={href}
        className="flex shrink-0 items-center gap-1 text-sm font-semibold text-primary-strong"
      >
        {action}
        <ArrowRight className="size-4" />
      </Link>
    </div>
  )
}

function CommunityImage({
  src,
  className,
  mediaType,
}: {
  src: string
  className?: string
  mediaType?: 'IMAGE' | 'VIDEO'
}) {
  const [failed, setFailed] = useState(false)
  if (failed)
    return (
      <div
        aria-hidden="true"
        className={cn('bg-gradient-to-br from-teal/15 via-background to-primary/10', className)}
      />
    )
  if (mediaType === 'VIDEO')
    return (
      <video
        src={src}
        muted
        loop
        playsInline
        preload="metadata"
        onError={() => setFailed(true)}
        className={className}
      />
    )
  return (
    <img src={src} alt="" loading="lazy" onError={() => setFailed(true)} className={className} />
  )
}

export function EmployeeHomePage() {
  const { user } = useAuth()
  const [thanksOpen, setThanksOpen] = useState(false)
  const now = useLiveNow()
  const eventsQuery = useAllEvents()
  const registrationsQuery = useMyRegistrations(user?.id)
  const clubsQuery = useClubs({ q: '', category: '', joinedOnly: false })
  const postsQuery = useCommunityPosts()
  const appreciationsQuery = useAppreciations(user?.employeeId ?? '')
  const gamificationQuery = useMyGamification()
  const tournamentsQuery = useTournaments()
  const mhcQuery = useMhcMe()

  const activeEventIds = useMemo(
    () =>
      new Set(
        (registrationsQuery.data ?? [])
          .filter((item) => isActiveStatus(item.status))
          .map((item) => item.eventId),
      ),
    [registrationsQuery.data],
  )
  const events = eventsQuery.data ?? []
  const upcoming = events
    .filter((event) => activeEventIds.has(event.id) && event.status === 'UPCOMING')
    .sort((a, b) => a.startAt.localeCompare(b.startAt))[0]
  const featured = events.filter((event) => event.status === 'UPCOMING').slice(0, 3)
  const joinedClubs = (clubsQuery.data ?? []).filter((club) => club.isJoined)
  const recommendedClubs = (clubsQuery.data ?? []).filter((club) => !club.isJoined).slice(0, 3)
  const recentPosts = (postsQuery.data ?? []).slice(0, 3)
  const sidebarClubs = recommendedClubs.length > 0 ? recommendedClubs : joinedClubs.slice(0, 4)
  const showingJoinedClubs = recommendedClubs.length === 0 && joinedClubs.length > 0
  const nearestTournaments = useMemo(
    () =>
      (tournamentsQuery.data ?? [])
        .filter((t) => t.status === 'REGISTRATION' || t.status === 'ONGOING')
        .sort((a, b) => a.startsAt.localeCompare(b.startsAt))
        .slice(0, 2),
    [tournamentsQuery.data],
  )

  if (
    eventsQuery.isPending ||
    registrationsQuery.isPending ||
    clubsQuery.isPending ||
    postsQuery.isPending ||
    appreciationsQuery.isPending
  )
    return <CenteredSpinner label="Đang chuẩn bị trang chủ…" />
  if (eventsQuery.isError || registrationsQuery.isError || clubsQuery.isError || postsQuery.isError)
    return <ErrorState title="Không thể tải trang chủ" description="Vui lòng thử tải lại trang." />

  const fallbackPoints = computeEngagementPoints({
    activeEvents: activeEventIds.size,
    joinedClubs: joinedClubs.length,
    appreciations: appreciationsQuery.data?.length ?? 0,
  })
  const gamification = gamificationQuery.data
  const points = gamification ? gamification.totalPoints : fallbackPoints
  const fallbackLevel = engagementLevel(points)
  const rankLevel = gamification?.rank.level ?? fallbackLevel.level
  const rankEmoji = gamification?.rank.emoji ?? '🌱'
  const nameParts = user?.fullName.trim().split(/\s+/) ?? []
  const firstName = nameParts.slice(-2).join(' ') || 'bạn'
  const canCreateEvent = user?.roles.some((role) => role === 'HR' || role === 'ADMIN') ?? false
  const isClubLeader = user?.roles.includes('CLUB_LEADER') ?? false
  const canCreateTournament = canCreateEvent || isClubLeader
  const planActionHref = canCreateEvent ? '/events/new' : isClubLeader ? '/clubs?tab=joined' : '/calendar'
  const planActionSub = canCreateEvent
    ? 'Tạo sự kiện mới'
    : isClubLeader
      ? 'Lịch sinh hoạt CLB'
      : 'Lịch trình cá nhân'
  return (
    <div className="space-y-6">
      <Card className="overflow-hidden border-0 bg-gradient-to-br from-white via-white to-primary/10 p-5 md:p-6">
        <div className="flex flex-col justify-between gap-6 md:flex-row md:items-center">
          <div>
            <p className="mb-2 text-sm font-semibold text-primary-strong">{formatTodayLong(now)}</p>
            <h1 className="text-3xl font-bold text-navy md:text-4xl">
              {greetingForTime(now)}, {firstName} <span aria-hidden="true">👋</span>
            </h1>
            <p className="mt-2 text-text-muted">
              Cùng tạo thêm một ngày kết nối và nhiều trải nghiệm ý nghĩa.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-2">
            <Link
              to="/events"
              className="rounded-xl bg-background px-4 py-3 text-center transition-all hover:bg-surface-elevated hover:shadow-sm"
              title="Xem danh sách sự kiện"
            >
              <strong className="block text-xl text-navy">{activeEventIds.size}</strong>
              <span className="text-xs text-text-muted">Sự kiện</span>
            </Link>
            <Link
              to="/clubs"
              className="rounded-xl bg-background px-4 py-3 text-center transition-all hover:bg-surface-elevated hover:shadow-sm"
              title="Xem các câu lạc bộ kết nối"
            >
              <strong className="block text-xl text-navy">{joinedClubs.length}</strong>
              <span className="text-xs text-text-muted">CLB</span>
            </Link>
            <Link
              to="/profile?points=1"
              className="rounded-xl bg-background px-4 py-3 text-center transition-all hover:bg-surface-elevated hover:shadow-sm cursor-pointer group"
              title="Bấm để xem chi tiết lịch sử tích điểm và bảng quy tắc"
            >
              <strong className="block text-xl text-primary group-hover:underline">{points}</strong>
              <span className="text-xs text-text-muted">
                {rankEmoji} Cấp {rankLevel}
              </span>
            </Link>
          </div>
        </div>
      </Card>

      {/* Thanh Tạo nhanh các hành động phổ biến */}
      <section aria-label="Tạo nhanh">
        <div className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-5">
          <Link
            to="/community?compose=1"
            className="group flex items-center gap-3 rounded-xl border border-border bg-surface px-3.5 py-3 shadow-card transition-all hover:border-primary/40 hover:shadow-md"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
              <PenSquare aria-hidden="true" className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-navy group-hover:text-primary-strong">
                Tạo bài viết
              </p>
              <p className="truncate text-[11px] text-text-muted">Chia sẻ cộng đồng</p>
            </div>
          </Link>

          <button
            type="button"
            onClick={() => setThanksOpen(true)}
            className="group flex items-center gap-3 rounded-xl border border-border bg-surface px-3.5 py-3 text-left shadow-card transition-all hover:border-rose-400/50 hover:shadow-md"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-rose-500/10 text-rose-600">
              <Heart aria-hidden="true" className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-navy group-hover:text-rose-600">
                Gửi lời cảm ơn
              </p>
              <p className="truncate text-[11px] text-text-muted">Ghi nhận đồng nghiệp</p>
            </div>
          </button>

          <Link
            to="/clubs/propose"
            className="group flex items-center gap-3 rounded-xl border border-border bg-surface px-3.5 py-3 shadow-card transition-all hover:border-teal/40 hover:shadow-md"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-teal/10 text-teal">
              <UserPlus aria-hidden="true" className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-navy group-hover:text-teal">
                Đề xuất CLB
              </p>
              <p className="truncate text-[11px] text-text-muted">Lập hội nhóm mới</p>
            </div>
          </Link>

          <Link
            to={planActionHref}
            className="group flex items-center gap-3 rounded-xl border border-border bg-surface px-3.5 py-3 shadow-card transition-all hover:border-sky-400/50 hover:shadow-md"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-sky-500/10 text-sky-700">
              <CalendarPlus aria-hidden="true" className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-navy group-hover:text-sky-700">
                Tạo kế hoạch
              </p>
              <p className="truncate text-[11px] text-text-muted">{planActionSub}</p>
            </div>
          </Link>

          <Link
            to={canCreateTournament ? '/tournaments/new' : '/tournaments'}
            className="group col-span-2 flex items-center gap-3 rounded-xl border border-border bg-surface px-3.5 py-3 shadow-card transition-all hover:border-amber-400/50 hover:shadow-md sm:col-span-1"
          >
            <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-amber-500/10 text-amber-700">
              <Trophy aria-hidden="true" className="size-4" />
            </span>
            <div className="min-w-0">
              <p className="truncate text-sm font-bold text-navy group-hover:text-amber-700">
                {canCreateTournament ? 'Tạo giải đấu' : 'Giải đấu nội bộ'}
              </p>
              <p className="truncate text-[11px] text-text-muted">
                {canCreateTournament ? 'Tổ chức thi đấu' : 'Xem & tham gia'}
              </p>
            </div>
          </Link>
        </div>
      </section>

      {mhcQuery.data?.isMember && (
        <Card className="border-primary/20 bg-gradient-to-br from-primary/5 via-surface to-surface p-5">
          <div className="flex flex-col gap-4 sm:flex-row sm:items-center">
            <span className="flex size-12 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
              <HeartPulse aria-hidden="true" className="size-6" />
            </span>
            <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2">
                <h2 className="font-heading text-lg font-bold text-navy">Hội MHC</h2>
                <Badge variant="success">{mhcQuery.data.attendanceSummary.rate}% điểm danh</Badge>
              </div>
              <p className="mt-1 text-sm text-text-muted">
                {mhcQuery.data.assignment
                  ? `CLB rèn luyện: ${mhcQuery.data.assignment.clubName}`
                  : 'Bạn cần chọn CLB rèn luyện để bắt đầu ghi nhận lịch tập.'}
                {mhcQuery.data.upcomingSessions[0] &&
                  ` · Buổi tới: ${formatFullDate(mhcQuery.data.upcomingSessions[0].startsAt)}`}
              </p>
            </div>
            <Link
              to={mhcQuery.data.requiredSelection ? '/mhc/select-club' : '/mhc'}
              className="inline-flex min-h-11 shrink-0 items-center gap-2 rounded-lg bg-primary px-4 text-sm font-bold text-white"
            >
              {mhcQuery.data.requiredSelection ? 'Chọn CLB' : 'Xem Hội MHC'}
              <ArrowRight className="size-4" />
            </Link>
          </div>
        </Card>
      )}

      {upcoming && (
        <section>
          <SectionTitle title="Lịch sắp tới của bạn" href="/calendar" action="Xem lịch" />
          <Card flush className="overflow-hidden">
            <div className="grid md:grid-cols-[220px_1fr]">
              <img
                src={upcoming.imageUrl || '/assets/brand/event-default.webp'}
                alt=""
                onError={(e) => {
                  const t = e.currentTarget
                  if (!t.src.endsWith('/assets/brand/event-default.webp')) {
                    t.src = '/assets/brand/event-default.webp'
                  }
                }}
                className="h-44 w-full object-cover bg-muted/20 md:h-full"
              />
              <div className="p-5 md:p-6">
                <Badge variant="primary">Sự kiện đã đăng ký</Badge>
                <h3 className="mt-3 text-xl font-bold text-navy md:text-2xl">{upcoming.title}</h3>
                <div className="mt-4 grid gap-2 text-sm text-text-muted sm:grid-cols-2">
                  <p className="flex gap-2">
                    <CalendarDays className="size-5 text-primary" />
                    {formatFullDate(upcoming.startAt)} ·{' '}
                    {formatTimeRange(upcoming.startAt, upcoming.endAt)}
                  </p>
                  <p className="flex gap-2">
                    <MapPin className="size-5 text-primary" />
                    {upcoming.locationName}
                  </p>
                </div>
                <Link
                  to={`/events/${upcoming.id}`}
                  className="mt-5 inline-flex items-center gap-2 rounded-lg bg-primary px-5 py-3 text-sm font-bold text-white"
                >
                  Chi tiết & lịch trình <ArrowRight className="size-4" />
                </Link>
              </div>
            </div>
          </Card>
        </section>
      )}

      {/* Hoạt động nổi bật & Giải đấu gần nhất */}
      <div className="grid gap-5 lg:grid-cols-2">
        <section>
          <SectionTitle title="Hoạt động nổi bật" href="/events" action="Xem tất cả" />
          {featured.length === 0 ? (
            <Card className="flex flex-col items-center justify-between gap-3 p-4 text-center sm:flex-row sm:text-left">
              <div className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <CalendarDays aria-hidden="true" className="size-5" />
                </span>
                <div>
                  <p className="text-sm font-bold text-navy">Chưa có hoạt động nổi bật sắp diễn ra</p>
                  <p className="text-xs text-text-muted">
                    Các sự kiện công ty mới nhất sẽ xuất hiện tại đây khi được công bố.
                  </p>
                </div>
              </div>
              <Link
                to="/events"
                className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-background px-3.5 text-xs font-bold text-navy transition-colors hover:border-primary/40 hover:text-primary-strong"
              >
                Sự kiện <ArrowRight aria-hidden="true" className="size-3.5" />
              </Link>
            </Card>
          ) : (
            <div className="grid gap-3 sm:grid-cols-2">
              {featured.slice(0, 2).map((event) => (
                <Link key={event.id} to={`/events/${event.id}`}>
                  <Card flush interactive className="h-full overflow-hidden">
                    <img
                      src={event.imageUrl || '/assets/brand/event-default.webp'}
                      alt=""
                      onError={(e) => {
                        const t = e.currentTarget
                        if (!t.src.endsWith('/assets/brand/event-default.webp')) {
                          t.src = '/assets/brand/event-default.webp'
                        }
                      }}
                      className="h-28 w-full object-cover bg-muted/20"
                    />
                    <div className="p-3.5">
                      <Badge variant="info">{event.organizer}</Badge>
                      <h3 className="mt-2 line-clamp-1 text-sm font-bold text-navy">{event.title}</h3>
                      <p className="mt-1.5 text-xs text-text-muted">
                        {formatFullDate(event.startAt)} · {formatTimeRange(event.startAt, event.endAt)}
                      </p>
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </section>

        <section>
          <SectionTitle title="Giải đấu gần nhất" href="/tournaments" action="Xem giải đấu" />
          {nearestTournaments.length === 0 ? (
            <Card className="flex flex-col items-center justify-between gap-3 p-4 text-center sm:flex-row sm:text-left">
              <div className="flex items-center gap-3">
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700">
                  <Trophy aria-hidden="true" className="size-5" />
                </span>
                <div>
                  <p className="text-sm font-bold text-navy">Chưa có giải đấu sắp diễn ra</p>
                  <p className="text-xs text-text-muted">
                    Lịch thi đấu hội thao và giải CLB mới nhất sẽ được cập nhật tại đây.
                  </p>
                </div>
              </div>
              <Link
                to="/tournaments"
                className="inline-flex min-h-9 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-background px-3.5 text-xs font-bold text-navy transition-colors hover:border-amber-400 hover:text-amber-700"
              >
                Giải đấu <ArrowRight aria-hidden="true" className="size-3.5" />
              </Link>
            </Card>
          ) : (
            <div className="flex flex-col gap-3">
              {nearestTournaments.map((t) => (
                <Link key={t.id} to={`/tournaments/${t.id}`} className="block">
                  <Card interactive className="flex items-center gap-3.5 p-3.5">
                    <span className="flex size-11 shrink-0 items-center justify-center rounded-xl bg-amber-500/15 text-amber-700">
                      <Trophy aria-hidden="true" className="size-5" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="truncate text-sm font-bold text-navy">{t.name}</h3>
                        <Badge variant={t.status === 'ONGOING' ? 'info' : 'success'}>
                          {TOURNAMENT_STATUS_LABELS[t.status]}
                        </Badge>
                      </div>
                      <p className="mt-1 truncate text-xs text-text-muted">
                        {formatFullDate(t.startsAt)} · {t.location}
                      </p>
                    </div>
                    <ArrowRight aria-hidden="true" className="size-4 shrink-0 text-primary" />
                  </Card>
                </Link>
              ))}
            </div>
          )}
        </section>
      </div>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <section className="flex flex-col">
          <SectionTitle title="Mới từ cộng đồng" href="/community" action="Xem bản tin" />
          {recentPosts.length > 0 ? (
            <div className="flex flex-col gap-3">
              {recentPosts.map((item) => (
                <Link key={item.id} to="/community" className="block">
                  <Card flush interactive className="overflow-hidden">
                    <div className="flex flex-col sm:flex-row">
                      <div className="flex min-w-0 flex-1 flex-col justify-between p-4">
                        <div>
                          <div className="flex flex-wrap items-center gap-2">
                            <Avatar
                              src={item.authorAvatarUrl}
                              name={item.authorName}
                              size="sm"
                            />
                            <div className="min-w-0 flex-1">
                              <div className="flex flex-wrap items-center gap-1 text-sm">
                                <span className="truncate font-bold text-navy">
                                  {item.authorName}
                                </span>
                                {item.clubName && (
                                  <>
                                    <ChevronRight
                                      aria-hidden="true"
                                      className="size-3.5 shrink-0 text-text-muted"
                                    />
                                    <span className="inline-flex items-center gap-1 rounded-full bg-teal/10 px-2 py-0.5 text-[11px] font-bold text-teal">
                                      <Users aria-hidden="true" className="size-3" />
                                      {item.clubName}
                                    </span>
                                  </>
                                )}
                              </div>
                              <p className="text-[11px] text-text-muted">{item.authorDepartment}</p>
                            </div>
                          </div>
                          <h3 className="mt-2.5 line-clamp-1 text-base font-bold text-navy">
                            {item.title}
                          </h3>
                          <p className="mt-1 line-clamp-2 text-sm leading-relaxed text-text-muted">
                            {item.content}
                          </p>
                        </div>
                        <div className="mt-3 flex items-center gap-4 text-xs text-text-muted">
                          <span className="inline-flex items-center gap-1">
                            <Heart aria-hidden="true" className="size-3.5 text-primary" />
                            {item.likeCount} tương tác
                          </span>
                          <span className="inline-flex items-center gap-1">
                            <MessageCircle aria-hidden="true" className="size-3.5" />
                            {item.commentCount} bình luận
                          </span>
                        </div>
                      </div>
                      {item.imageUrl && (
                        <div className="flex h-44 shrink-0 items-center justify-center border-t border-border/60 bg-navy/[0.04] sm:h-auto sm:w-52 sm:border-l sm:border-t-0">
                          <CommunityImage
                            src={item.imageUrl}
                            mediaType={item.mediaType}
                            className="h-full max-h-44 w-full object-contain sm:max-h-48"
                          />
                        </div>
                      )}
                    </div>
                  </Card>
                </Link>
              ))}
            </div>
          ) : (
            <Link to="/community" className="block">
              <Card className="flex flex-col items-center justify-center p-6 text-center">
                <p className="text-sm font-bold text-navy">Chưa có bài viết cộng đồng mới</p>
                <p className="mt-1 max-w-sm text-xs text-text-muted">
                  Chia sẻ khoảnh khắc, câu chuyện hoặc lời cảm ơn đồng nghiệp để mở màn bảng tin
                  Mỹ Lan nhé.
                </p>
                <span className="mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary/10 px-4 text-xs font-bold text-primary-strong">
                  Chia sẻ bài viết đầu tiên <ArrowRight aria-hidden="true" className="size-3.5" />
                </span>
              </Card>
            </Link>
          )}
        </section>
        <section className="flex flex-col gap-5 xl:sticky xl:top-20 xl:max-h-[calc(100dvh-6rem)] xl:overflow-y-auto xl:pr-0.5">
          {/* 1. Bảng vàng Vinh danh đặt lên trên cùng cột phải, thẳng hàng với tiêu đề Mới từ cộng đồng */}
          <div>
            <SectionTitle title="Bảng vàng Vinh danh" href="/leaderboard" action="Xem đầy đủ" />
            <GamificationLeaderboard compact hideHeader />
          </div>

          {/* 2. Câu lạc bộ của bạn / Gợi ý CLB đặt ngay phía dưới */}
          <div>
            <SectionTitle
              title={showingJoinedClubs ? 'Câu lạc bộ của bạn' : 'Câu lạc bộ dành cho bạn'}
              href="/clubs"
              action={showingJoinedClubs ? 'Tất cả CLB' : 'Khám phá'}
            />
            <Card className="space-y-2.5 p-4">
              {sidebarClubs.length === 0 ? (
                <div className="flex flex-col items-start justify-between gap-3 rounded-lg bg-background p-4 sm:flex-row sm:items-center">
                  <div>
                    <p className="text-sm font-bold text-navy">Chưa có câu lạc bộ nào</p>
                    <p className="mt-0.5 text-xs text-text-muted">
                      Bạn có thể đề xuất thành lập CLB mới cho anh chị em cùng sở thích.
                    </p>
                  </div>
                  <Link
                    to="/clubs/propose"
                    className="inline-flex min-h-9 shrink-0 items-center gap-1 rounded-lg bg-primary px-3.5 text-xs font-bold text-white transition-colors hover:bg-primary-strong"
                  >
                    Đề xuất CLB mới
                  </Link>
                </div>
              ) : (
                <>
                  {sidebarClubs.map((club) => (
                    <Link
                      key={club.id}
                      to={`/clubs/${club.id}`}
                      className="flex items-center gap-3 rounded-lg bg-background p-2.5 transition-colors hover:bg-border/40"
                    >
                      <img
                        src={club.imageUrl}
                        alt=""
                        className="size-11 shrink-0 rounded-lg object-cover"
                      />
                      <div className="min-w-0 flex-1">
                        <h3 className="truncate text-sm font-bold text-navy">{club.name}</h3>
                        <p className="text-xs text-text-muted">
                          {club.memberCount} thành viên
                          {club.isJoined ? ' · Đã tham gia' : ''}
                        </p>
                      </div>
                      <ArrowRight className="size-4 shrink-0 text-primary" />
                    </Link>
                  ))}
                  <Link
                    to="/clubs/propose"
                    className="mt-1 flex min-h-9 items-center justify-center rounded-lg border border-dashed border-border text-xs font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-primary-strong"
                  >
                    + Đề xuất thành lập CLB mới
                  </Link>
                </>
              )}
            </Card>
          </div>
        </section>
      </div>

      <SendAppreciationDialog open={thanksOpen} onOpenChange={setThanksOpen} />
    </div>
  )
}
