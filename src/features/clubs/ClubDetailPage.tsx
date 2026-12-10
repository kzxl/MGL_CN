import { useState } from 'react'
import {
  CalendarDays,
  CalendarPlus,
  Check,
  ChevronLeft,
  Clock,
  Lock,
  MapPin,
  MessageSquare,
  Shield,
  ShieldCheck,
  UserCheck,
  UserMinus,
  Users,
  X,
  ZoomIn,
} from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/ErrorState'
import { ImageLightbox, type LightboxImage } from '@/components/ui/ImageLightbox'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/toast-context'
import { useAuth } from '@/features/auth/AuthContext'
import { useStartDirectThread } from '@/features/chat/chat-query'
import {
  useReviewClubJoinRequest,
  useUpdateClubMemberRole,
} from '@/features/club-leader/club-leader-query'
import { useClub, useClubDetails, useToggleClubMembership } from '@/features/clubs/club-query'
import type { ClubCategory } from '@/features/clubs/club-types'
import { CLUB_CATEGORY_LABELS } from '@/features/clubs/mock-clubs-data'
import { CommunityPostCard } from '@/features/community/CommunityPostCard'
import { useCommunityActions, useCommunityPosts } from '@/features/community/community-query'
import { formatFullDate, formatTimeRange } from '@/features/events/event-format'

const CLUB_HIGHLIGHTS_BY_CATEGORY: Record<ClubCategory, [string, string, string]> = {
  SPORT: ['Rèn luyện thể lực', 'Tinh thần đồng đội', 'Giao lưu & Thi đấu'],
  LEARNING: ['Chia sẻ tri thức', 'Phát triển kỹ năng', 'Kết nối chuyên môn'],
  ART: ['Sáng tạo nghệ thuật', 'Lưu giữ khoảnh khắc', 'Cộng đồng đam mê'],
  LIFESTYLE: ['Cân bằng cuộc sống', 'Chia sẻ cởi mở', 'Gắn kết đồng nghiệp'],
  VOLUNTEER: ['Lan tỏa yêu thương', 'Chung tay vì cộng đồng', 'Hành động bền vững'],
}

export function ClubDetailPage() {
  const { clubId } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const { toast } = useToast()
  const startDirectMutation = useStartDirectThread()
  const [lightboxImage, setLightboxImage] = useState<LightboxImage | null>(null)
  const [showJoinForm, setShowJoinForm] = useState(false)
  const [joinNote, setJoinNote] = useState('')
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({})
  const clubQuery = useClub(clubId)
  const detailsQuery = useClubDetails(clubId)
  const membership = useToggleClubMembership()
  const reviewMutation = useReviewClubJoinRequest(clubId ?? '')
  const roleMutation = useUpdateClubMemberRole(clubId ?? '')
  const postsQuery = useCommunityPosts('CLUB')
  const communityActions = useCommunityActions()

  if (clubQuery.isLoading)
    return (
      <div role="status" aria-label="Đang tải chi tiết câu lạc bộ" className="space-y-5">
        <Skeleton className="h-72 rounded-xl" />
        <Skeleton className="h-64 rounded-xl" />
      </div>
    )
  if (clubQuery.isError)
    return (
      <ErrorState
        title="Không tải được câu lạc bộ"
        description="Vui lòng thử lại sau."
        onRetry={() => void clubQuery.refetch()}
      />
    )
  if (!clubQuery.data)
    return (
      <ErrorState
        title="Không tìm thấy câu lạc bộ"
        description="Câu lạc bộ có thể đã ngừng hoạt động hoặc đường dẫn không đúng."
        action={
          <Link
            to="/clubs"
            className="inline-flex min-h-11 items-center rounded-lg bg-primary px-5 text-sm font-bold text-white"
          >
            Quay lại danh sách CLB
          </Link>
        }
      />
    )
  if (!user) return null

  const club = clubQuery.data
  const details = detailsQuery.data
  const clubPosts = postsQuery.data?.filter((post) => post.clubId === club.id) ?? []
  const isLeader = club.myClubRole === 'LEADER' || club.leaderUserId === user.id
  const isDeputy = club.myClubRole === 'DEPUTY'
  const canOpenMyClub =
    user.roles.includes('CLUB_LEADER') && (isLeader || isDeputy)
  const canViewInternal = Boolean(details?.canViewInternal || club.isJoined || isLeader)
  const canManage = Boolean(details?.canManage)
  const canAppointDeputy = Boolean(details?.canAppointDeputy)
  const highlights =
    CLUB_HIGHLIGHTS_BY_CATEGORY[club.category] ?? CLUB_HIGHLIGHTS_BY_CATEGORY.LIFESTYLE
  const isPendingRequest = !club.isJoined && club.joinRequestStatus === 'PENDING'

  const handleSubmitJoinRequest = () => {
    membership.mutate(
      { id: club.id, note: joinNote.trim() || undefined },
      {
        onSuccess: (updated) => {
          setShowJoinForm(false)
          setJoinNote('')
          toast(
            updated.isJoined
              ? `Đã tham gia ${updated.name}.`
              : `Đã gửi yêu cầu tham gia ${updated.name}. Ban chủ nhiệm CLB sẽ xem xét và duyệt sớm.`,
            { variant: 'success' },
          )
        },
        onError: (err) =>
          toast(err instanceof Error ? err.message : 'Không thể gửi yêu cầu tham gia.', {
            variant: 'error',
          }),
      },
    )
  }

  const handleCancelOrLeave = () => {
    membership.mutate(club.id, {
      onSuccess: (updated) => {
        if (isPendingRequest) {
          toast(`Đã hủy yêu cầu xin gia nhập ${updated.name}.`, { variant: 'info' })
        } else if (!updated.isJoined) {
          toast(`Đã rời ${updated.name}.`, { variant: 'info' })
        }
      },
      onError: (err) =>
        toast(err instanceof Error ? err.message : 'Không thể thực hiện thao tác.', {
          variant: 'error',
        }),
    })
  }

  return (
    <div className="flex flex-col gap-6">
      <Link
        to="/clubs"
        className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-text-muted hover:text-primary-strong"
      >
        <ChevronLeft aria-hidden="true" className="size-4" /> Câu lạc bộ
      </Link>
      <section className="overflow-hidden rounded-xl border border-border bg-surface shadow-card">
        <div
          onClick={() =>
            setLightboxImage({
              src: club.imageUrl,
              title: `Ảnh bìa CLB ${club.name}`,
              subtitle: CLUB_CATEGORY_LABELS[club.category] ?? club.category,
            })
          }
          className="group relative h-52 cursor-pointer bg-background sm:h-72"
          title="Bấm để xem ảnh bìa CLB phóng to"
        >
          <img
            src={club.imageUrl}
            alt={`Ảnh bìa ${club.name}`}
            className="size-full object-cover transition-transform duration-300 group-hover:scale-[1.01]"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-navy/85 via-navy/30 to-transparent"
          />
          <div className="absolute right-4 top-4 flex items-center gap-2">
            {club.visibility === 'PRIVATE' && (
              <span className="inline-flex items-center gap-1.5 rounded-full bg-navy/85 px-3 py-1.5 text-xs font-bold text-white shadow-xs backdrop-blur-xs">
                <Lock aria-hidden="true" className="size-3.5" /> Nhóm riêng tư
              </span>
            )}
            <span className="inline-flex items-center gap-1.5 rounded-full bg-surface/95 px-3 py-1.5 text-xs font-bold text-teal shadow-xs backdrop-blur-xs">
              <ShieldCheck aria-hidden="true" className="size-4" /> CLB chính thức
            </span>
          </div>
          <div className="absolute inset-x-0 bottom-0 p-5 text-white sm:p-7">
            <div className="flex items-center gap-4">
              {club.logoUrl && (
                <div
                  onClick={(e) => {
                    e.stopPropagation()
                    setLightboxImage({
                      src: club.logoUrl!,
                      title: `Logo CLB ${club.name}`,
                      subtitle: CLUB_CATEGORY_LABELS[club.category] ?? club.category,
                    })
                  }}
                  className="group/logo relative shrink-0 cursor-pointer"
                  title="Bấm để xem logo CLB"
                >
                  <img
                    src={club.logoUrl}
                    alt={`Logo ${club.name}`}
                    className="size-16 shrink-0 rounded-xl border-2 border-white/90 bg-white object-cover shadow-md transition-transform duration-200 group-hover/logo:scale-105 sm:size-20"
                  />
                  <span className="absolute inset-0 flex items-center justify-center rounded-xl bg-navy/30 opacity-0 transition-opacity group-hover/logo:opacity-100">
                    <ZoomIn className="size-5 text-white" />
                  </span>
                </div>
              )}
              <div className="min-w-0 flex-1">
                <span className="inline-block rounded-full bg-navy/65 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white/95 backdrop-blur-xs">
                  {CLUB_CATEGORY_LABELS[club.category] ?? club.category}
                </span>
                <h1 className="mt-1.5 font-heading text-2xl font-bold text-white drop-shadow-sm sm:text-4xl">
                  {club.name}
                </h1>
              </div>
            </div>
          </div>
        </div>
        <div className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:justify-between sm:p-6">
          <div className="flex flex-wrap gap-x-5 gap-y-2 text-sm text-text-muted">
            <span className="inline-flex items-center gap-1.5">
              <Users aria-hidden="true" className="size-4 text-teal" /> {club.memberCount} thành
              viên
            </span>
            <span className="inline-flex items-center gap-1.5">
              <CalendarDays aria-hidden="true" className="size-4 text-primary" />{' '}
              {club.meetingSchedule}
            </span>
            <span className="inline-flex items-center gap-1.5">
              <MapPin aria-hidden="true" className="size-4 text-navy" /> {club.location}
            </span>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            {canViewInternal && (
              <Link
                to={`/chat?club=${club.id}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-navy px-4 text-sm font-bold text-white transition-colors hover:bg-navy/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-navy"
              >
                <MessageSquare aria-hidden="true" className="size-4" />
                Nhóm chat CLB
              </Link>
            )}
            {canOpenMyClub && (
              <Link
                to={`/my-club?club=${club.id}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border-[1.5px] border-primary bg-primary/5 px-4 text-sm font-bold text-primary-strong transition-colors hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <CalendarPlus aria-hidden="true" className="size-4" />
                Quản lý CLB
                {(details?.pendingRequests.length ?? club.pendingRequestCount ?? 0) > 0 && (
                  <span className="rounded-full bg-primary px-2 py-0.5 text-xs text-white">
                    {details?.pendingRequests.length ?? club.pendingRequestCount}
                  </span>
                )}
              </Link>
            )}
            {isLeader ? (
              <Badge variant="primary" className="px-3 py-2 text-xs">
                <Shield aria-hidden="true" className="mr-1 size-3.5" />
                Trưởng CLB
              </Badge>
            ) : club.isJoined ? (
              <div className="flex items-center gap-2">
                {isDeputy && (
                  <Badge variant="info" className="px-3 py-2 text-xs">
                    <Shield aria-hidden="true" className="mr-1 size-3.5" />
                    Phó CLB
                  </Badge>
                )}
                <Button
                  loading={membership.isPending}
                  variant="secondary"
                  onClick={handleCancelOrLeave}
                  title="Bấm để rời khỏi câu lạc bộ"
                >
                  <Check aria-hidden="true" className="size-4 text-teal" />
                  Đang tham gia (Rời CLB)
                </Button>
              </div>
            ) : isPendingRequest ? (
              <div className="flex flex-wrap items-center gap-2">
                <Badge variant="warning" className="px-3 py-2 text-xs">
                  <Clock aria-hidden="true" className="mr-1 size-3.5" />
                  Đang chờ Ban chủ nhiệm duyệt
                </Badge>
                <Button
                  loading={membership.isPending}
                  variant="secondary"
                  size="sm"
                  onClick={handleCancelOrLeave}
                >
                  Hủy yêu cầu
                </Button>
              </div>
            ) : (
              <Button
                loading={membership.isPending}
                variant="primary"
                onClick={() => setShowJoinForm((prev) => !prev)}
              >
                Đăng ký tham gia CLB
              </Button>
            )}
          </div>
        </div>

        {showJoinForm && !club.isJoined && !isPendingRequest && (
          <div className="border-t border-border bg-background/70 px-5 py-4 sm:px-6">
            <p className="text-sm font-bold text-navy">Gửi yêu cầu xin gia nhập {club.name}</p>
            <p className="mt-1 text-xs text-text-muted">
              Yêu cầu của bạn sẽ được gửi tới Trưởng CLB và Phó CLB (Ban chủ nhiệm) để xét duyệt.
            </p>
            <div className="mt-3 flex flex-col gap-2 sm:flex-row">
              <input
                type="text"
                maxLength={300}
                value={joinNote}
                onChange={(e) => setJoinNote(e.target.value)}
                placeholder="Giới thiệu ngắn về bạn hoặc lịch rảnh có thể tham gia (không bắt buộc)…"
                className="h-11 flex-1 rounded-lg border border-border bg-surface px-3.5 text-sm outline-none focus:border-primary"
              />
              <div className="flex gap-2">
                <Button loading={membership.isPending} onClick={handleSubmitJoinRequest}>
                  Gửi yêu cầu
                </Button>
                <Button
                  variant="ghost"
                  onClick={() => {
                    setShowJoinForm(false)
                    setJoinNote('')
                  }}
                >
                  Hủy
                </Button>
              </div>
            </div>
          </div>
        )}
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-6">
          <section className="rounded-xl border border-border bg-surface p-5 shadow-card sm:p-6">
            <h2 className="font-heading text-xl font-bold text-navy">
              Về chúng tôi & Tinh thần CLB
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-text-muted">{club.description}</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {highlights.map((value) => (
                <div key={value} className="rounded-lg bg-background p-4">
                  <Check aria-hidden="true" className="size-5 text-teal" />
                  <p className="mt-2 text-sm font-bold text-navy">{value}</p>
                </div>
              ))}
            </div>
          </section>

          {canManage && (details?.pendingRequests.length ?? 0) > 0 && (
            <section className="rounded-xl border border-warning/40 bg-surface p-5 shadow-card sm:p-6">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-heading text-xl font-bold text-navy">
                    Yêu cầu xin gia nhập chờ duyệt
                  </h2>
                  <p className="mt-0.5 text-xs text-text-muted">
                    Ban chủ nhiệm (Trưởng CLB / Phó CLB) và Quản trị viên có thể duyệt trực tiếp tại đây.
                  </p>
                </div>
                <Badge variant="warning">{details!.pendingRequests.length} chờ duyệt</Badge>
              </div>
              <div className="mt-4 space-y-3">
                {details!.pendingRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-col gap-3 rounded-lg border border-border bg-background/60 p-4"
                  >
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-navy">{req.name}</span>
                        <Badge variant="neutral">{req.employeeId}</Badge>
                        <span className="text-xs text-text-muted">
                          {req.department} · {req.company}
                        </span>
                      </div>
                      <span className="text-xs text-text-muted">
                        {formatFullDate(req.createdAt)}
                      </span>
                    </div>
                    {req.note && (
                      <p className="text-sm text-text">
                        <span className="font-semibold text-text-muted">Lời nhắn:</span> {req.note}
                      </p>
                    )}
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                      <input
                        type="text"
                        value={reviewNotes[req.id] ?? ''}
                        onChange={(e) =>
                          setReviewNotes((prev) => ({ ...prev, [req.id]: e.target.value }))
                        }
                        placeholder="Ghi chú duyệt / lý do từ chối (tùy chọn)…"
                        className="h-9 flex-1 rounded-lg border border-border bg-surface px-3 text-xs outline-none focus:border-primary"
                      />
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          loading={reviewMutation.isPending}
                          onClick={() =>
                            reviewMutation.mutate(
                              {
                                requestId: req.id,
                                decision: 'APPROVE',
                                reviewNote: reviewNotes[req.id],
                              },
                              {
                                onSuccess: () =>
                                  toast(`Đã duyệt ${req.name} gia nhập ${club.name}.`, {
                                    variant: 'success',
                                  }),
                                onError: (err) =>
                                  toast(
                                    err instanceof Error ? err.message : 'Không thể duyệt yêu cầu.',
                                    { variant: 'error' },
                                  ),
                              },
                            )
                          }
                        >
                          <Check aria-hidden="true" className="size-4" />
                          Chấp nhận
                        </Button>
                        <Button
                          size="sm"
                          variant="secondary"
                          loading={reviewMutation.isPending}
                          onClick={() =>
                            reviewMutation.mutate(
                              {
                                requestId: req.id,
                                decision: 'REJECT',
                                reviewNote: reviewNotes[req.id],
                              },
                              {
                                onSuccess: () =>
                                  toast(`Đã từ chối yêu cầu của ${req.name}.`, {
                                    variant: 'info',
                                  }),
                                onError: (err) =>
                                  toast(
                                    err instanceof Error
                                      ? err.message
                                      : 'Không thể từ chối yêu cầu.',
                                    { variant: 'error' },
                                  ),
                              },
                            )
                          }
                        >
                          <X aria-hidden="true" className="size-4" />
                          Từ chối
                        </Button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </section>
          )}

          {canViewInternal ? (
            <>
              <section className="rounded-xl border border-border bg-surface p-5 shadow-card sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-heading text-xl font-bold text-navy">
                      Lịch sinh hoạt & Buổi tập CLB
                    </h2>
                    <p className="mt-0.5 text-xs text-text-muted">
                      Thông tin dành riêng cho thành viên CLB.
                    </p>
                  </div>
                  <Badge variant="info">{details?.sessions.length ?? 0} buổi</Badge>
                </div>
                {detailsQuery.isLoading ? (
                  <Skeleton className="mt-4 h-24 rounded-lg" />
                ) : !details || details.sessions.length === 0 ? (
                  <p className="mt-4 rounded-lg border border-dashed border-border p-6 text-center text-sm text-text-muted">
                    CLB chưa có lịch buổi tập nào được tạo.
                  </p>
                ) : (
                  <div className="mt-4 space-y-3">
                    {details.sessions.map((session) => (
                      <div
                        key={session.id}
                        className="flex flex-col gap-2 rounded-lg border border-border bg-background/50 p-4 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 space-y-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="font-bold text-navy">{session.title}</p>
                            {session.mhcRequired && <Badge variant="primary">MHC</Badge>}
                          </div>
                          <p className="text-xs text-text-muted">
                            {formatFullDate(session.startsAt)} ·{' '}
                            {formatTimeRange(session.startsAt, session.endsAt)} · {session.location}
                          </p>
                          {session.topic && (
                            <p className="text-xs text-text-muted">Chủ đề: {session.topic}</p>
                          )}
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {session.myAttendanceStatus && (
                            <Badge
                              variant={
                                session.myAttendanceStatus === 'PRESENT'
                                  ? 'success'
                                  : session.myAttendanceStatus === 'EXCUSED'
                                    ? 'warning'
                                    : 'error'
                              }
                            >
                              {session.myAttendanceStatus === 'PRESENT'
                                ? 'Bạn đã có mặt'
                                : session.myAttendanceStatus === 'EXCUSED'
                                  ? 'Nghỉ có phép'
                                  : 'Vắng'}
                            </Badge>
                          )}
                          <Badge
                            variant={
                              session.status === 'CANCELLED'
                                ? 'error'
                                : session.status === 'COMPLETED'
                                  ? 'neutral'
                                  : 'success'
                            }
                          >
                            {session.status === 'CANCELLED'
                              ? 'Đã hủy'
                              : session.status === 'COMPLETED'
                                ? 'Đã kết thúc'
                                : 'Sắp diễn ra'}
                          </Badge>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="rounded-xl border border-border bg-surface p-5 shadow-card sm:p-6">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div>
                    <h2 className="font-heading text-xl font-bold text-navy">
                      Danh sách thành viên CLB
                    </h2>
                    <p className="mt-0.5 text-xs text-text-muted">
                      {canAppointDeputy
                        ? 'Bạn có thể bổ nhiệm Phó CLB để chia sẻ quyền xét duyệt và quản lý CLB.'
                        : 'Các đồng nghiệp đang cùng sinh hoạt trong CLB.'}
                    </p>
                  </div>
                  <Badge variant="success">{details?.members.length ?? club.memberCount} thành viên</Badge>
                </div>
                {detailsQuery.isLoading ? (
                  <Skeleton className="mt-4 h-32 rounded-lg" />
                ) : !details || details.members.length === 0 ? (
                  <p className="mt-4 rounded-lg border border-dashed border-border p-6 text-center text-sm text-text-muted">
                    Chưa có dữ liệu thành viên.
                  </p>
                ) : (
                  <div className="mt-4 divide-y divide-border rounded-lg border border-border">
                    {details.members.map((member) => (
                      <div
                        key={`${member.userId}-${member.source}`}
                        className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 text-sm"
                      >
                        <div className="min-w-0">
                          <div className="flex flex-wrap items-center gap-2">
                            <span className="font-semibold text-navy">{member.name}</span>
                            <span className="text-xs text-text-muted">({member.employeeId})</span>
                            <Badge
                              variant={
                                member.clubRole === 'LEADER'
                                  ? 'primary'
                                  : member.clubRole === 'DEPUTY'
                                    ? 'info'
                                    : 'neutral'
                              }
                            >
                              {member.clubRole === 'LEADER'
                                ? 'Trưởng CLB'
                                : member.clubRole === 'DEPUTY'
                                  ? 'Phó CLB'
                                  : 'Thành viên'}
                            </Badge>
                          </div>
                          <p className="text-xs text-text-muted">
                            {member.department} · {member.company}
                          </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                          {member.userId !== user?.id && (
                            <Button
                              size="sm"
                              variant="ghost"
                              loading={startDirectMutation.isPending}
                              onClick={() =>
                                startDirectMutation.mutate(member.userId, {
                                  onSuccess: (thread) => void navigate(`/chat?dm=${thread.id}`),
                                  onError: (err) =>
                                    toast(
                                      err instanceof Error
                                        ? err.message
                                        : 'Không thể mở cuộc trò chuyện.',
                                      { variant: 'error' },
                                    ),
                                })
                              }
                            >
                              <MessageSquare aria-hidden="true" className="size-4" />
                              Nhắn riêng
                            </Button>
                          )}
                          {canAppointDeputy && member.clubRole !== 'LEADER' && (
                            <div>
                              {member.clubRole === 'DEPUTY' ? (
                                <Button
                                  size="sm"
                                  variant="ghost"
                                  loading={roleMutation.isPending}
                                  onClick={() =>
                                    roleMutation.mutate(
                                      { userId: member.userId, clubRole: 'MEMBER' },
                                      {
                                        onSuccess: () =>
                                          toast(`Đã gỡ quyền Phó CLB của ${member.name}.`, {
                                            variant: 'info',
                                          }),
                                      },
                                    )
                                  }
                                >
                                  <UserMinus aria-hidden="true" className="size-4" />
                                  Gỡ Phó CLB
                                </Button>
                              ) : (
                                <Button
                                  size="sm"
                                  variant="secondary"
                                  loading={roleMutation.isPending}
                                  onClick={() =>
                                    roleMutation.mutate(
                                      { userId: member.userId, clubRole: 'DEPUTY' },
                                      {
                                        onSuccess: () =>
                                          toast(
                                            `Đã bổ nhiệm ${member.name} làm Phó CLB (Ban chủ nhiệm).`,
                                            { variant: 'success' },
                                          ),
                                      },
                                    )
                                  }
                                >
                                  <UserCheck aria-hidden="true" className="size-4" />
                                  Bổ nhiệm Phó CLB
                                </Button>
                              )}
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          ) : (
            <section className="rounded-xl border border-dashed border-border bg-surface p-6 text-center shadow-card">
              <div className="mx-auto flex size-11 items-center justify-center rounded-full bg-navy/5 text-navy">
                <Lock aria-hidden="true" className="size-5" />
              </div>
              <h2 className="mt-3 font-heading text-lg font-bold text-navy">
                Không gian nội bộ dành cho thành viên CLB
              </h2>
              <p className="mx-auto mt-1.5 max-w-lg text-sm text-text-muted">
                {isPendingRequest
                  ? 'Yêu cầu gia nhập của bạn đang chờ Ban chủ nhiệm CLB xét duyệt. Sau khi được duyệt, bạn sẽ xem được lịch tập chi tiết và danh sách thành viên.'
                  : 'Đăng ký tham gia và chờ Ban chủ nhiệm CLB duyệt để xem lịch sinh hoạt chi tiết, danh sách thành viên và các hoạt động nội bộ.'}
              </p>
            </section>
          )}

          <section aria-labelledby="club-posts-title" className="flex flex-col gap-4">
            <h2 id="club-posts-title" className="font-heading text-xl font-bold text-navy">
              Bài viết & Cảm nhận
            </h2>
            {clubPosts.length === 0 ? (
              <div className="rounded-xl border border-dashed border-border bg-surface p-8 text-center text-sm text-text-muted">
                CLB chưa có bài viết công khai.
              </div>
            ) : (
              clubPosts.map((post) => (
                <CommunityPostCard
                  key={post.id}
                  post={post}
                  currentUserName={user.fullName}
                  likePending={communityActions.toggleLike.isPending}
                  commentPending={communityActions.addComment.isPending}
                  onToggleLike={(postId, reaction) =>
                    communityActions.toggleLike.mutate({ postId, reaction })
                  }
                  onAddComment={(postId, content) =>
                    communityActions.addComment.mutate({
                      postId,
                      authorName: user.fullName,
                      content,
                    })
                  }
                />
              ))
            )}
          </section>
        </div>

        <aside className="flex flex-col gap-4">
          <section className="rounded-xl border border-border bg-surface p-5 shadow-card">
            <h2 className="font-heading text-lg font-bold text-navy">Lịch sinh hoạt định kỳ</h2>
            <p className="mt-3 text-sm font-semibold text-text">{club.meetingSchedule}</p>
            <p className="mt-1 text-sm text-text-muted">{club.location}</p>
          </section>
          <section className="rounded-xl border border-border bg-surface p-5 shadow-card">
            <h2 className="font-heading text-lg font-bold text-navy">Ban chủ nhiệm CLB</h2>
            <div className="mt-3 space-y-3">
              <div>
                <p className="text-sm font-bold text-text">
                  {details?.committee.leader?.name || club.leaderName}
                </p>
                <p className="text-xs text-text-muted">
                  Trưởng câu lạc bộ
                  {details?.committee.leader?.department
                    ? ` · ${details.committee.leader.department}`
                    : ''}
                </p>
              </div>
              {details && details.committee.deputies.length > 0 && (
                <div className="space-y-2 border-t border-border pt-3">
                  {details.committee.deputies.map((deputy) => (
                    <div key={deputy.userId ?? deputy.name}>
                      <p className="text-sm font-semibold text-navy">{deputy.name}</p>
                      <p className="text-xs text-text-muted">
                        Phó CLB{deputy.department ? ` · ${deputy.department}` : ''}
                      </p>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </section>
          <section className="rounded-xl border border-primary/20 bg-primary/5 p-5">
            <h2 className="font-heading text-lg font-bold text-navy">Quyền lợi & Gia nhập</h2>
            <p className="mt-2 text-sm leading-relaxed text-text-muted">
              Đăng ký tham gia miễn phí; Ban chủ nhiệm CLB (Trưởng / Phó CLB) sẽ xét duyệt yêu cầu
              để bạn tham gia sinh hoạt định kỳ, nhận thông báo lịch tập và đóng góp ý tưởng.
            </p>
          </section>
        </aside>
      </div>

      <ImageLightbox image={lightboxImage} onClose={() => setLightboxImage(null)} />
    </div>
  )
}
