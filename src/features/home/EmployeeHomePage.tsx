import { ArrowRight, CalendarDays, HeartPulse, MapPin, Sparkles, Trophy, Users } from 'lucide-react'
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
import { useAllEvents } from '@/features/events/event-query'
import { formatFullDate, formatTimeRange } from '@/features/events/event-format'
import { useMyRegistrations } from '@/features/events/registration/registration-query'
import { isActiveStatus } from '@/features/events/registration/registration-types'
import { useMhcMe } from '@/features/mhc/mhc-query'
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
  const now = useLiveNow()
  const eventsQuery = useAllEvents()
  const registrationsQuery = useMyRegistrations(user?.id)
  const clubsQuery = useClubs({ q: '', category: '', joinedOnly: false })
  const postsQuery = useCommunityPosts()
  const appreciationsQuery = useAppreciations(user?.employeeId ?? '')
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
  const post = postsQuery.data?.[0]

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

  const points = computeEngagementPoints({
    activeEvents: activeEventIds.size,
    joinedClubs: joinedClubs.length,
    appreciations: appreciationsQuery.data?.length ?? 0,
  })
  const level = engagementLevel(points)
  const nameParts = user?.fullName.trim().split(/\s+/) ?? []
  const firstName = nameParts.slice(-2).join(' ') || 'bạn'
  return (
    <div className="space-y-8">
      <Card className="overflow-hidden border-0 bg-gradient-to-br from-white via-white to-primary/10 p-6 md:p-8">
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
              <span className="text-xs text-text-muted">Điểm</span>
            </Link>
          </div>
        </div>
      </Card>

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

      <section>
        <SectionTitle title="Hoạt động nổi bật" href="/events" action="Xem tất cả" />
        {featured.length === 0 ? (
          <Card className="flex flex-col items-center justify-between gap-3 p-5 text-center sm:flex-row sm:text-left">
            <div className="flex items-center gap-3">
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                <CalendarDays aria-hidden="true" className="size-5" />
              </span>
              <div>
                <p className="text-sm font-bold text-navy">Chưa có hoạt động nổi bật sắp diễn ra</p>
                <p className="text-xs text-text-muted">
                  Các sự kiện công ty mới nhất sẽ xuất hiện tại đây ngay khi được công bố.
                </p>
              </div>
            </div>
            <Link
              to="/events"
              className="inline-flex min-h-10 shrink-0 items-center gap-1.5 rounded-lg border border-border bg-background px-4 text-xs font-bold text-navy transition-colors hover:border-primary/40 hover:text-primary-strong"
            >
              Xem trang Sự kiện <ArrowRight aria-hidden="true" className="size-3.5" />
            </Link>
          </Card>
        ) : (
          <div className="grid gap-4 md:grid-cols-3">
            {featured.map((event) => (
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
                    className="h-36 w-full object-cover bg-muted/20"
                  />
                  <div className="p-4">
                    <Badge variant="info">{event.organizer}</Badge>
                    <h3 className="mt-3 line-clamp-2 font-bold text-navy">{event.title}</h3>
                    <p className="mt-3 text-xs text-text-muted">
                      {formatFullDate(event.startAt)} · {formatTimeRange(event.startAt, event.endAt)}
                    </p>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
        )}
      </section>

      <div className="grid gap-6 lg:grid-cols-[minmax(0,1.5fr)_minmax(300px,1fr)]">
        <section className="flex flex-col">
          <SectionTitle title="Mới từ cộng đồng" href="/community" action="Xem bản tin" />
          <Link to="/community" className="flex w-full flex-1">
            <Card flush interactive className="flex h-full w-full flex-col overflow-hidden">
              {post ? (
                <>
                  <div className="p-5">
                    <div className="flex items-center gap-3">
                      <Avatar
                        src={post.authorAvatarUrl}
                        name={post.authorName}
                        className="size-11"
                      />
                      <div>
                        <h3 className="font-bold text-navy">{post.authorName}</h3>
                        <p className="text-xs text-text-muted">{post.authorDepartment}</p>
                      </div>
                    </div>
                    <h4 className="mt-4 text-lg font-bold text-navy">{post.title}</h4>
                    <p className="mt-2 line-clamp-3 text-sm leading-6 text-text-muted">
                      {post.content}
                    </p>
                  </div>
                  {post.imageUrl ? (
                    <div className="min-h-56 flex-1 overflow-hidden">
                      <CommunityImage
                        src={post.imageUrl}
                        mediaType={post.mediaType}
                        className="h-full min-h-56 w-full object-cover"
                      />
                    </div>
                  ) : (
                    <div
                      aria-hidden="true"
                      className="min-h-40 flex-1 bg-gradient-to-br from-teal/15 via-background to-primary/10"
                    />
                  )}
                </>
              ) : (
                <div className="flex flex-1 flex-col items-center justify-center p-6 text-center">
                  <p className="text-sm font-bold text-navy">Chưa có bài viết cộng đồng mới</p>
                  <p className="mt-1 max-w-sm text-xs text-text-muted">
                    Chia sẻ khoảnh khắc, câu chuyện hoặc lời cảm ơn đồng nghiệp để mở màn bảng tin
                    Mỹ Lan nhé.
                  </p>
                  <span className="mt-4 inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary/10 px-4 text-xs font-bold text-primary-strong">
                    Chia sẻ bài viết đầu tiên <ArrowRight aria-hidden="true" className="size-3.5" />
                  </span>
                </div>
              )}
            </Card>
          </Link>
        </section>
        <section>
          <SectionTitle title="Câu lạc bộ dành cho bạn" href="/clubs" action="Khám phá" />
          <Card className="space-y-3 p-4">
            {recommendedClubs.length === 0 ? (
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
              recommendedClubs.map((club) => (
                <Link
                  key={club.id}
                  to={`/clubs/${club.id}`}
                  className="flex items-center gap-3 rounded-lg bg-background p-3"
                >
                  <img src={club.imageUrl} alt="" className="size-12 rounded-lg object-cover" />
                  <div className="min-w-0 flex-1">
                    <h3 className="truncate font-bold text-navy">{club.name}</h3>
                    <p className="text-xs text-text-muted">{club.memberCount} thành viên</p>
                  </div>
                  <ArrowRight className="size-4 text-primary" />
                </Link>
              ))
            )}
          </Card>
          <Link
            to="/profile?points=1"
            className="mt-4 block rounded-xl bg-navy p-5 text-white shadow-card transition-all hover:bg-navy-light hover:shadow-lg cursor-pointer"
            title="Bấm để xem chi tiết lịch sử tích điểm và bảng quy tắc"
          >
            <div className="flex items-start gap-3">
              <div className="rounded-lg bg-white/10 p-3">
                <Trophy />
              </div>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between">
                  <p className="text-sm text-white/70">Hành trình gắn kết · Cấp {level.level}</p>
                  <span className="text-xs text-gold underline">Chi tiết điểm →</span>
                </div>
                <h3 className="mt-1 text-lg font-bold">
                  {points === 0
                    ? 'Bắt đầu tích điểm gắn kết'
                    : `Còn ${level.toNext} điểm để lên cấp ${level.level + 1}`}
                </h3>
                <div className="mt-3 h-2 overflow-hidden rounded-full bg-white/20">
                  <div
                    className="h-full rounded-full bg-gold transition-[width]"
                    style={{ width: `${level.progress}%` }}
                  />
                </div>
                <p className="mt-2 flex items-center gap-1 text-xs text-white/70">
                  <Sparkles className="size-3" />
                  {points === 0
                    ? 'Tham gia sự kiện, CLB và nhận lời cảm ơn để tích điểm.'
                    : `${points} điểm · Duy trì hoạt động mỗi tuần nhé!`}
                </p>
              </div>
            </div>
          </Link>
        </section>
      </div>

      <section>
        <SectionTitle title="Lối tắt" href="/profile" action="Hồ sơ của tôi" />
        <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
          {[
            [CalendarDays, 'Lịch cá nhân', '/calendar'],
            [Users, 'Cộng đồng', '/community'],
            [Trophy, 'Vé của tôi', '/my-tickets'],
            [Sparkles, 'Khám phá CLB', '/clubs'],
          ].map(([Icon, label, href]) => (
            <Link
              key={String(label)}
              to={String(href)}
              className="flex items-center gap-3 rounded-xl border border-border bg-surface p-4 font-bold text-navy shadow-card"
            >
              <Icon className="size-5 text-primary" />
              {String(label)}
            </Link>
          ))}
        </div>
      </section>
    </div>
  )
}
