import { useMemo, useState } from 'react'
import {
  CalendarPlus,
  Check,
  ClipboardCheck,
  Copy,
  Globe,
  ImagePlus,
  Link2,
  Lock,
  Pencil,
  RefreshCw,
  Save,
  Search,
  Shield,
  Trash2,
  UserCheck,
  UserMinus,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { useSearchParams } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { CenteredSpinner } from '@/components/ui/CenteredSpinner'
import { Dialog, DialogContent } from '@/components/ui/Dialog'
import { ErrorState } from '@/components/ui/ErrorState'
import { ImageUploadField } from '@/components/ui/ImageUploadField'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/toast-context'
import { useAuth } from '@/features/auth/AuthContext'
import { useDirectChatUsers } from '@/features/chat/chat-query'
import { CLUB_CATEGORY_LABELS } from '@/features/clubs/mock-clubs-data'
import type { ClubCategory } from '@/features/clubs/club-types'
import { formatFullDate, formatTimeRange } from '@/features/events/event-format'
import { currentMonthRange, toVietnamIso } from '@/features/admin/mhc/mhc-form-utils'
import type { LeaderSession } from './club-leader-types'
import { ClubLeaderAttendanceDialog } from './ClubLeaderAttendanceDialog'
import { ClubLeaderSessionDialog } from './ClubLeaderSessionDialog'
import {
  useAddMyClubMember,
  useDeleteMyClubSession,
  useGenerateMyClubInviteLink,
  useMyClubJoinRequests,
  useMyClubMembers,
  useMyClubs,
  useMyClubSessions,
  useReviewClubJoinRequest,
  useUpdateClubMemberRole,
  useUpdateMyClubBranding,
  useUpdateMyClubVisibility,
} from './club-leader-query'
import { isApiMode } from '@/lib/api-client'

function dateInput(iso: string) {
  return iso ? iso.slice(0, 10) : ''
}

export function MyClubPage() {
  const clubsQuery = useMyClubs()
  const clubs = useMemo(() => clubsQuery.data?.clubs ?? [], [clubsQuery.data])
  const hasActiveClubs = clubsQuery.data?.hasActiveClubs ?? false
  const [searchParams] = useSearchParams()
  const [selectedClubId, setSelectedClubId] = useState('')
  const requestedClubId = searchParams.get('club') ?? ''
  const clubId =
    selectedClubId || clubs.find((item) => item.id === requestedClubId)?.id || clubs[0]?.id || ''
  const club = clubs.find((item) => item.id === clubId)
  const range = currentMonthRange()
  const [from, setFrom] = useState(dateInput(range.from))
  const [to, setTo] = useState(dateInput(range.to))
  const sessionsQuery = useMyClubSessions(
    clubId,
    from ? toVietnamIso(`${from}T00:00`) : undefined,
    to ? toVietnamIso(`${to}T23:59:59`) : undefined,
  )
  const { toast } = useToast()
  const { user } = useAuth()
  const membersQuery = useMyClubMembers(clubId)
  const joinRequestsQuery = useMyClubJoinRequests(clubId)
  const reviewMutation = useReviewClubJoinRequest(clubId)
  const roleMutation = useUpdateClubMemberRole(clubId)
  const brandingMutation = useUpdateMyClubBranding(clubId)
  const visibilityMutation = useUpdateMyClubVisibility(clubId)
  const addMemberMutation = useAddMyClubMember(clubId)
  const inviteLinkMutation = useGenerateMyClubInviteLink(clubId)
  const deleteSessionMutation = useDeleteMyClubSession(clubId)
  const [reviewNotes, setReviewNotes] = useState<Record<string, string>>({})
  const [sessionDialogOpen, setSessionDialogOpen] = useState(false)
  const [editing, setEditing] = useState<LeaderSession | null>(null)
  const [deletingSession, setDeletingSession] = useState<LeaderSession | null>(null)
  const [attendanceSession, setAttendanceSession] = useState<LeaderSession | null>(null)
  const [brandingDialogOpen, setBrandingDialogOpen] = useState(false)
  const [draftImageUrl, setDraftImageUrl] = useState<string | null>(null)
  const [draftLogoUrl, setDraftLogoUrl] = useState<string | null>(null)
  const [inviteDialogOpen, setInviteDialogOpen] = useState(false)
  const [inviteSearch, setInviteSearch] = useState('')
  const [inviteLinkDialogOpen, setInviteLinkDialogOpen] = useState(false)
  const [copiedLink, setCopiedLink] = useState(false)
  const inviteUsersQuery = useDirectChatUsers(inviteSearch, inviteDialogOpen)

  const clubOptions = useMemo(
    () => clubs.map((item) => ({ value: item.id, label: item.name })),
    [clubs],
  )

  if (!isApiMode()) {
    return (
      <Card className="p-6 text-sm text-text-muted">
        Quản lý CLB chỉ khả dụng khi ứng dụng kết nối API thật (`VITE_DATA_SOURCE=api`).
      </Card>
    )
  }
  if (clubsQuery.isPending) return <CenteredSpinner label="Đang tải câu lạc bộ…" />
  if (clubsQuery.isError)
    return (
      <ErrorState
        title="Không thể tải câu lạc bộ"
        description="Vui lòng thử tải lại trang."
        onRetry={() => void clubsQuery.refetch()}
      />
    )
  if (clubs.length === 0) {
    return (
      <Card className="p-6">
        <h1 className="font-heading text-2xl font-bold text-navy">
          {hasActiveClubs ? 'CLB của tôi' : 'Chưa có câu lạc bộ hoạt động'}
        </h1>
        <p className="mt-2 text-sm text-text-muted">
          {hasActiveClubs
            ? 'Bạn chưa được phân công CLB. Vui lòng liên hệ quản trị viên để được gán CLB phụ trách.'
            : 'Hệ thống chưa có CLB nào đang hoạt động.'}
        </p>
      </Card>
    )
  }

  const sessions = sessionsQuery.data ?? []
  const members = membersQuery.data ?? []
  const allJoinRequests = joinRequestsQuery.data ?? []
  const pendingRequests = allJoinRequests.filter((item) => item.status === 'PENDING')
  const recentReviewedRequests = allJoinRequests.filter((item) => item.status !== 'PENDING').slice(0, 5)
  const isLeader = club?.myRole !== 'DEPUTY'
  const isAdmin = Boolean(user?.roles.includes('ADMIN'))
  const canEditBranding = Boolean(
    club && (isAdmin || club.leaderUserId === user?.id || club.myRole === 'DEPUTY'),
  )

  function openBrandingDialog() {
    if (!club) return
    setDraftImageUrl(club.imageUrl ?? null)
    setDraftLogoUrl(club.logoUrl ?? null)
    setBrandingDialogOpen(true)
  }

  function handleToggleVisibility() {
    if (!club) return
    const nextMode = club.visibility === 'PRIVATE' ? 'PUBLIC' : 'PRIVATE'
    visibilityMutation.mutate(nextMode, {
      onSuccess: () => {
        toast(
          nextMode === 'PRIVATE'
            ? `Đã chuyển ${club.name} sang chế độ Riêng tư (chỉ thành viên trong nhóm thấy).`
            : `Đã chuyển ${club.name} sang chế độ Công khai (hiển thị với toàn thể nhân viên).`,
          { variant: 'success' },
        )
      },
      onError: (err) => {
        toast(
          err instanceof Error ? err.message : 'Không thể đổi chế độ hoạt động CLB.',
          { variant: 'error' },
        )
      },
    })
  }

  function openInviteLinkDialog() {
    setCopiedLink(false)
    setInviteLinkDialogOpen(true)
    if (club && !club.inviteCode) {
      inviteLinkMutation.mutate(undefined, {
        onError: (err) =>
          toast(err instanceof Error ? err.message : 'Không thể tạo link mời.', {
            variant: 'error',
          }),
      })
    }
  }

  function handleCopyInviteLink() {
    if (!club?.inviteCode) return
    const url = `${window.location.origin}/clubs/invite/${club.inviteCode}`
    void navigator.clipboard.writeText(url).then(() => {
      setCopiedLink(true)
      toast('Đã sao chép link mời CLB!', { variant: 'success' })
      window.setTimeout(() => setCopiedLink(false), 2000)
    })
  }

  function handleSaveBranding() {
    brandingMutation.mutate(
      { imageUrl: draftImageUrl, logoUrl: draftLogoUrl },
      {
        onSuccess: () => {
          toast('Đã cập nhật ảnh bìa và logo câu lạc bộ.', { variant: 'success' })
          setBrandingDialogOpen(false)
        },
        onError: (err) => {
          toast(
            err instanceof Error ? err.message : 'Không thể cập nhật ảnh bìa / logo CLB.',
            { variant: 'error' },
          )
        },
      },
    )
  }

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
        <div>
          <Badge variant="primary">Quản lý CLB</Badge>
          <h1 className="mt-3 font-heading text-3xl font-bold text-navy">CLB của tôi</h1>
          <p className="mt-2 max-w-2xl text-sm text-text-muted">
            Theo dõi thành viên, tạo lịch sinh hoạt và điểm danh cho câu lạc bộ bạn phụ trách.
          </p>
        </div>
        {clubs.length > 1 && (
          <Select
            label="Câu lạc bộ"
            value={clubId}
            onChange={(event) => setSelectedClubId(event.target.value)}
            options={clubOptions}
            className="min-w-64"
          />
        )}
      </header>

      {club && (
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-start gap-4">
              {club.logoUrl && (
                <img
                  src={club.logoUrl}
                  alt={`Logo ${club.name}`}
                  className="size-16 shrink-0 rounded-2xl border border-border object-cover shadow-xs"
                />
              )}
              <div>
                <h2 className="font-heading text-2xl font-bold text-navy">{club.name}</h2>
                <p className="mt-1 text-sm text-text-muted">{club.description}</p>
                <div className="mt-3 flex flex-wrap gap-2">
                  <Badge variant="info">
                    {CLUB_CATEGORY_LABELS[club.category as ClubCategory] ?? club.category}
                  </Badge>
                  <Badge variant="success">
                    <Users aria-hidden="true" className="mr-1 size-3" /> {club.memberCount} thành viên
                  </Badge>
                  <Badge variant={club.visibility === 'PRIVATE' ? 'warning' : 'neutral'}>
                    {club.visibility === 'PRIVATE' ? (
                      <>
                        <Lock aria-hidden="true" className="mr-1 size-3" /> Riêng tư (nội bộ nhóm)
                      </>
                    ) : (
                      <>
                        <Globe aria-hidden="true" className="mr-1 size-3" /> Công khai
                      </>
                    )}
                  </Badge>
                  {club.mhcEligible && <Badge variant="primary">Đủ điều kiện MHC</Badge>}
                  <Badge variant="neutral">Trưởng CLB: {club.leaderName}</Badge>
                  <Badge variant={club.myRole === 'DEPUTY' ? 'info' : 'primary'}>
                    <Shield aria-hidden="true" className="mr-1 size-3" />
                    {club.myRole === 'DEPUTY' ? 'Vai trò của bạn: Phó CLB' : 'Vai trò của bạn: Trưởng CLB'}
                  </Badge>
                  {pendingRequests.length > 0 && (
                    <Badge variant="warning">{pendingRequests.length} đơn xin gia nhập chờ duyệt</Badge>
                  )}
                </div>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              {canEditBranding && (
                <>
                  <Button
                    variant="secondary"
                    loading={visibilityMutation.isPending}
                    onClick={handleToggleVisibility}
                    title={
                      club.visibility === 'PRIVATE'
                        ? 'Chuyển sang Công khai để toàn thể nhân viên nhìn thấy CLB'
                        : 'Chuyển sang Riêng tư để ẩn CLB khỏi người ngoài nhóm'
                    }
                  >
                    {club.visibility === 'PRIVATE' ? (
                      <>
                        <Globe aria-hidden="true" className="size-4" />
                        Chuyển Công khai
                      </>
                    ) : (
                      <>
                        <Lock aria-hidden="true" className="size-4" />
                        Chuyển Riêng tư
                      </>
                    )}
                  </Button>
                  <Button variant="secondary" onClick={openBrandingDialog}>
                    <ImagePlus aria-hidden="true" className="size-4" />
                    Đổi ảnh bìa / Logo
                  </Button>
                </>
              )}
              <Button
                onClick={() => {
                  setEditing(null)
                  setSessionDialogOpen(true)
                }}
              >
                <CalendarPlus aria-hidden="true" className="size-4" />
                Tạo lịch thi đấu
              </Button>
            </div>
          </div>
        </Card>
      )}

      <Card flush className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
          <div>
            <h2 className="font-heading text-lg font-bold text-navy">
              Yêu cầu xin gia nhập CLB
            </h2>
            <p className="text-xs text-text-muted">
              Trưởng CLB và Phó CLB (Ban chủ nhiệm) đều có quyền xét duyệt thành viên mới.
            </p>
          </div>
          <Badge variant={pendingRequests.length > 0 ? 'warning' : 'neutral'}>
            {pendingRequests.length} chờ duyệt
          </Badge>
        </div>
        <div className="p-4">
          {joinRequestsQuery.isPending ? (
            <p className="py-4 text-center text-sm text-text-muted">Đang tải danh sách yêu cầu…</p>
          ) : pendingRequests.length === 0 ? (
            <p className="py-4 text-center text-sm text-text-muted">
              Hiện chưa có yêu cầu xin gia nhập nào đang chờ duyệt.
            </p>
          ) : (
            <div className="space-y-3">
              {pendingRequests.map((req) => (
                <div
                  key={req.id}
                  className="flex flex-col gap-3 rounded-lg border border-border bg-background/60 p-4 lg:flex-row lg:items-center lg:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <p className="font-bold text-navy">{req.name}</p>
                      <Badge variant="neutral">{req.employeeId}</Badge>
                      <span className="text-xs text-text-muted">
                        {req.department} · {req.company}
                      </span>
                    </div>
                    {req.note && (
                      <p className="text-sm text-text">
                        <span className="font-semibold text-text-muted">Lời nhắn:</span> {req.note}
                      </p>
                    )}
                    <p className="text-xs text-text-muted">
                      Gửi lúc: {formatFullDate(req.createdAt)}
                    </p>
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row sm:items-center">
                    <input
                      type="text"
                      value={reviewNotes[req.id] ?? ''}
                      onChange={(e) =>
                        setReviewNotes((prev) => ({ ...prev, [req.id]: e.target.value }))
                      }
                      placeholder="Ghi chú / lý do (không bắt buộc)"
                      className="h-9 rounded-lg border border-border bg-surface px-3 text-xs outline-none focus:border-primary sm:w-56"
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
                              onSuccess: () => {
                                toast(`Đã duyệt ${req.name} vào CLB.`, { variant: 'success' })
                                setReviewNotes((prev) => {
                                  const next = { ...prev }
                                  delete next[req.id]
                                  return next
                                })
                              },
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
                              onSuccess: () => {
                                toast(`Đã từ chối yêu cầu của ${req.name}.`, { variant: 'info' })
                                setReviewNotes((prev) => {
                                  const next = { ...prev }
                                  delete next[req.id]
                                  return next
                                })
                              },
                              onError: (err) =>
                                toast(
                                  err instanceof Error ? err.message : 'Không thể từ chối yêu cầu.',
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
          )}

          {recentReviewedRequests.length > 0 && (
            <div className="mt-4 border-t border-border pt-3">
              <p className="mb-2 text-xs font-semibold uppercase tracking-wide text-text-muted">
                Đã xử lý gần đây
              </p>
              <div className="space-y-1.5 text-xs text-text-muted">
                {recentReviewedRequests.map((req) => (
                  <div
                    key={req.id}
                    className="flex flex-wrap items-center justify-between gap-2 rounded-md bg-background/50 px-3 py-2"
                  >
                    <span>
                      <strong className="text-navy">{req.name}</strong> ({req.employeeId})
                      {req.reviewNote ? ` · "${req.reviewNote}"` : ''}
                    </span>
                    <div className="flex items-center gap-2">
                      {req.reviewerName && <span>Bởi {req.reviewerName}</span>}
                      <Badge
                        variant={
                          req.status === 'APPROVED'
                            ? 'success'
                            : req.status === 'REJECTED'
                              ? 'error'
                              : 'neutral'
                        }
                      >
                        {req.status === 'APPROVED'
                          ? 'Đã duyệt'
                          : req.status === 'REJECTED'
                            ? 'Đã từ chối'
                            : 'Đã hủy'}
                      </Badge>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </Card>

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block text-sm font-semibold text-text">
            Từ ngày
            <input
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              className="field-control mt-1.5"
            />
          </label>
          <label className="block text-sm font-semibold text-text">
            Đến ngày
            <input
              type="date"
              value={to}
              onChange={(event) => setTo(event.target.value)}
              className="field-control mt-1.5"
            />
          </label>
          <div className="flex items-end">
            <Badge variant="info">{sessions.length} buổi tập</Badge>
          </div>
        </div>
      </Card>

      <Card flush className="overflow-hidden">
        <div className="border-b border-border p-4">
          <h2 className="font-heading text-lg font-bold text-navy">Lịch sinh hoạt CLB</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-background text-xs uppercase text-text-muted">
              <tr>
                <th className="p-3">Buổi tập</th>
                <th className="p-3">Thời gian</th>
                <th className="p-3">Địa điểm</th>
                <th className="p-3">MHC</th>
                <th className="p-3">Trạng thái</th>
                <th className="p-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {sessionsQuery.isPending && (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-text-muted">
                    Đang tải lịch sinh hoạt…
                  </td>
                </tr>
              )}
              {sessionsQuery.isError && (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-error">
                    Không tải được lịch sinh hoạt.
                  </td>
                </tr>
              )}
              {!sessionsQuery.isPending && !sessionsQuery.isError && sessions.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-text-muted">
                    Chưa có buổi tập trong khoảng thời gian này.
                  </td>
                </tr>
              )}
              {sessions.map((session) => (
                <tr key={session.id} className="border-t border-border align-top">
                  <td className="max-w-64 p-3">
                    <p className="font-bold text-navy">{session.title}</p>
                    {session.topic && <p className="text-xs text-text-muted">{session.topic}</p>}
                    {session.coach && (
                      <p className="text-xs text-text-muted">HLV: {session.coach}</p>
                    )}
                  </td>
                  <td className="whitespace-nowrap p-3 text-xs text-text-muted">
                    <p>{formatFullDate(session.startsAt)}</p>
                    <p>{formatTimeRange(session.startsAt, session.endsAt)}</p>
                  </td>
                  <td className="p-3 text-xs text-text-muted">{session.location}</td>
                  <td className="p-3">
                    <Badge variant={session.mhcRequired ? 'primary' : 'neutral'}>
                      {session.mhcRequired ? 'Bắt buộc' : 'Tự nguyện'}
                    </Badge>
                  </td>
                  <td className="p-3">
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
                  </td>
                  <td className="p-3">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setAttendanceSession(session)}
                      >
                        <ClipboardCheck aria-hidden="true" className="size-4" />
                        Điểm danh
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditing(session)
                          setSessionDialogOpen(true)
                        }}
                      >
                        <Pencil aria-hidden="true" className="size-4" />
                        Sửa
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        className="text-error hover:bg-error/10 hover:text-error"
                        onClick={() => setDeletingSession(session)}
                      >
                        <Trash2 aria-hidden="true" className="size-4" />
                        Xóa
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card flush className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border p-4">
          <div>
            <h2 className="font-heading text-lg font-bold text-navy">Thành viên CLB</h2>
            <p className="text-xs text-text-muted">
              {isLeader
                ? 'Trưởng CLB có thể bổ nhiệm Phó CLB (Ban chủ nhiệm) để cùng duyệt thành viên và tổ chức sinh hoạt.'
                : 'Danh sách thành viên chính thức và Ban chủ nhiệm CLB.'}
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="neutral">{members.length} thành viên</Badge>
            <Button size="sm" variant="secondary" onClick={openInviteLinkDialog}>
              <Link2 aria-hidden="true" className="size-4" />
              Link mời
            </Button>
            <Button
              size="sm"
              variant="secondary"
              onClick={() => {
                setInviteSearch('')
                setInviteDialogOpen(true)
              }}
            >
              <UserPlus aria-hidden="true" className="size-4" />
              Mời / Thêm thành viên
            </Button>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[780px] text-left text-sm">
            <thead className="bg-background text-xs uppercase text-text-muted">
              <tr>
                <th className="p-3">Thành viên</th>
                <th className="p-3">Phòng ban</th>
                <th className="p-3">Vai trò CLB</th>
                <th className="p-3">Nguồn</th>
                {isLeader && <th className="p-3 text-right">Phân quyền Ban chủ nhiệm</th>}
              </tr>
            </thead>
            <tbody>
              {membersQuery.isPending && (
                <tr>
                  <td colSpan={isLeader ? 5 : 4} className="p-6 text-center text-text-muted">
                    Đang tải thành viên…
                  </td>
                </tr>
              )}
              {membersQuery.isError && (
                <tr>
                  <td colSpan={isLeader ? 5 : 4} className="p-6 text-center text-error">
                    Không tải được thành viên CLB.
                  </td>
                </tr>
              )}
              {!membersQuery.isPending && !membersQuery.isError && members.length === 0 && (
                <tr>
                  <td colSpan={isLeader ? 5 : 4} className="p-6 text-center text-text-muted">
                    CLB chưa có thành viên.
                  </td>
                </tr>
              )}
              {members.map((member) => {
                const role = member.clubRole ?? 'MEMBER'
                return (
                  <tr key={`${member.userId}-${member.source}`} className="border-t border-border">
                    <td className="p-3">
                      <p className="font-semibold text-navy">{member.name}</p>
                      <p className="text-xs text-text-muted">{member.employeeId}</p>
                    </td>
                    <td className="p-3 text-xs text-text-muted">
                      {member.department} · {member.company}
                    </td>
                    <td className="p-3">
                      <Badge
                        variant={
                          role === 'LEADER' ? 'primary' : role === 'DEPUTY' ? 'info' : 'neutral'
                        }
                      >
                        {role === 'LEADER'
                          ? 'Trưởng CLB'
                          : role === 'DEPUTY'
                            ? 'Phó CLB'
                            : 'Thành viên'}
                      </Badge>
                    </td>
                    <td className="p-3">
                      <Badge variant={member.source === 'MHC' ? 'primary' : 'info'}>
                        {member.source === 'MHC' ? 'Hội MHC' : 'Thành viên CLB'}
                      </Badge>
                    </td>
                    {isLeader && (
                      <td className="p-3 text-right">
                        {role === 'LEADER' ? (
                          <span className="text-xs text-text-muted">Chủ nhiệm CLB</span>
                        ) : role === 'DEPUTY' ? (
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
                                  onError: (err) =>
                                    toast(
                                      err instanceof Error
                                        ? err.message
                                        : 'Không thể cập nhật vai trò.',
                                      { variant: 'error' },
                                    ),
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
                                  onError: (err) =>
                                    toast(
                                      err instanceof Error
                                        ? err.message
                                        : 'Không thể cập nhật vai trò.',
                                      { variant: 'error' },
                                    ),
                                },
                              )
                            }
                          >
                            <UserCheck aria-hidden="true" className="size-4" />
                            Bổ nhiệm Phó CLB
                          </Button>
                        )}
                      </td>
                    )}
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>

      {sessionDialogOpen && (
        <ClubLeaderSessionDialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setSessionDialogOpen(false)
              setEditing(null)
            }
          }}
          clubId={clubId}
          session={editing}
        />
      )}
      {deletingSession && (
        <Dialog open onOpenChange={(open) => !open && setDeletingSession(null)}>
          <DialogContent
            title="Xóa lịch sinh hoạt CLB?"
            description={`Bạn chắc chắn muốn xóa buổi "${deletingSession.title}"? Dữ liệu điểm danh của buổi này (nếu có) cũng sẽ bị xóa vĩnh viễn.`}
          >
            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="secondary"
                disabled={deleteSessionMutation.isPending}
                onClick={() => setDeletingSession(null)}
              >
                Hủy
              </Button>
              <Button
                variant="danger"
                loading={deleteSessionMutation.isPending}
                onClick={() =>
                  deleteSessionMutation.mutate(deletingSession.id, {
                    onSuccess: () => {
                      toast(`Đã xóa lịch sinh hoạt "${deletingSession.title}".`, {
                        variant: 'success',
                      })
                      setDeletingSession(null)
                    },
                    onError: (err) =>
                      toast(
                        err instanceof Error ? err.message : 'Không thể xóa lịch sinh hoạt.',
                        { variant: 'error' },
                      ),
                  })
                }
              >
                <Trash2 aria-hidden="true" className="size-4" />
                Xóa buổi tập
              </Button>
            </div>
          </DialogContent>
        </Dialog>
      )}

      {attendanceSession && (
        <ClubLeaderAttendanceDialog
          open
          onOpenChange={(open) => {
            if (!open) setAttendanceSession(null)
          }}
          clubId={clubId}
          session={attendanceSession}
        />
      )}

      <Dialog open={inviteLinkDialogOpen} onOpenChange={setInviteLinkDialogOpen}>
        <DialogContent
          title="Link mời tham gia CLB"
          description={`Gửi link này cho đồng nghiệp để họ có thể tham gia trực tiếp vào ${club?.name ?? 'CLB'} (kể cả khi CLB đang ở chế độ Riêng tư).`}
        >
          <div className="space-y-4">
            {club?.inviteCode ? (
              <>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={`${window.location.origin}/clubs/invite/${club.inviteCode}`}
                    onFocus={(e) => e.currentTarget.select()}
                    className="h-10 min-w-0 flex-1 rounded-lg border border-border bg-background px-3 text-xs font-medium text-navy outline-none"
                  />
                  <Button size="sm" onClick={handleCopyInviteLink}>
                    {copiedLink ? (
                      <>
                        <Check aria-hidden="true" className="size-4" />
                        Đã chép
                      </>
                    ) : (
                      <>
                        <Copy aria-hidden="true" className="size-4" />
                        Sao chép
                      </>
                    )}
                  </Button>
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3">
                  <p className="text-xs text-text-muted">
                    Đổi link mới sẽ tự động vô hiệu hóa link cũ.
                  </p>
                  <Button
                    size="sm"
                    variant="secondary"
                    loading={inviteLinkMutation.isPending}
                    onClick={() =>
                      inviteLinkMutation.mutate(undefined, {
                        onSuccess: () =>
                          toast('Đã tạo link mời mới (link cũ đã bị hủy).', { variant: 'success' }),
                        onError: (err) =>
                          toast(err instanceof Error ? err.message : 'Không thể đổi link mời.', {
                            variant: 'error',
                          }),
                      })
                    }
                  >
                    <RefreshCw aria-hidden="true" className="size-3.5" />
                    Đổi link mới
                  </Button>
                </div>
              </>
            ) : (
              <p className="py-4 text-center text-xs text-text-muted">
                Đang khởi tạo link mời…
              </p>
            )}
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={inviteDialogOpen} onOpenChange={setInviteDialogOpen}>
        <DialogContent
          title="Mời / Thêm thành viên vào CLB"
          description={`Tìm nhân viên theo tên, mã NV hoặc phòng ban để thêm trực tiếp vào ${club?.name ?? 'CLB'} (đặc biệt hữu ích cho CLB Riêng tư).`}
        >
          <div className="space-y-3">
            <div className="relative">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted"
              />
              <input
                type="text"
                autoFocus
                value={inviteSearch}
                onChange={(e) => setInviteSearch(e.target.value)}
                placeholder="Nhập tên, mã NV hoặc phòng ban…"
                className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm outline-none focus:border-primary"
              />
            </div>
            <div className="max-h-72 space-y-1 overflow-y-auto">
              {inviteUsersQuery.isLoading ? (
                <p className="py-6 text-center text-xs text-text-muted">Đang tìm nhân viên…</p>
              ) : (inviteUsersQuery.data ?? []).length === 0 ? (
                <p className="py-6 text-center text-xs text-text-muted">
                  Không tìm thấy nhân viên phù hợp.
                </p>
              ) : (
                (inviteUsersQuery.data ?? []).map((colleague) => {
                  const alreadyInClub = members.some((m) => m.userId === colleague.id)
                  return (
                    <div
                      key={colleague.id}
                      className="flex items-center justify-between gap-3 rounded-lg border border-transparent px-2.5 py-2 hover:border-border hover:bg-background"
                    >
                      <div className="min-w-0">
                        <p className="truncate text-sm font-bold text-navy">{colleague.fullName}</p>
                        <p className="truncate text-xs text-text-muted">
                          {colleague.employeeId} · {colleague.department}
                        </p>
                      </div>
                      {alreadyInClub ? (
                        <Badge variant="success">Đã tham gia</Badge>
                      ) : (
                        <Button
                          size="sm"
                          loading={addMemberMutation.isPending}
                          onClick={() =>
                            addMemberMutation.mutate(colleague.id, {
                              onSuccess: () =>
                                toast(`Đã thêm ${colleague.fullName} vào ${club?.name ?? 'CLB'}.`, {
                                  variant: 'success',
                                }),
                              onError: (err) =>
                                toast(
                                  err instanceof Error
                                    ? err.message
                                    : 'Không thể thêm thành viên.',
                                  { variant: 'error' },
                                ),
                            })
                          }
                        >
                          <UserPlus aria-hidden="true" className="size-3.5" />
                          Thêm
                        </Button>
                      )}
                    </div>
                  )
                })
              )}
            </div>
          </div>
        </DialogContent>
      </Dialog>

      <Dialog open={brandingDialogOpen} onOpenChange={setBrandingDialogOpen}>
        <DialogContent
          title="Đổi ảnh bìa & Logo CLB"
          description={`Cập nhật hình ảnh nhận diện cho ${club?.name ?? 'câu lạc bộ'}. Chỉ Trưởng CLB, Phó CLB và Quản trị viên (Admin) được phép thay đổi.`}
        >
          <div className="space-y-5">
            <ImageUploadField
              label="Ảnh bìa câu lạc bộ"
              value={draftImageUrl}
              onChange={setDraftImageUrl}
              hint="Ảnh ngang (16:9) JPEG/PNG/WebP, tối đa 5 MB."
              disabled={brandingMutation.isPending}
            />
            <ImageUploadField
              label="Logo câu lạc bộ"
              value={draftLogoUrl}
              onChange={setDraftLogoUrl}
              hint="Ảnh vuông JPEG/PNG/WebP, tối đa 5 MB."
              aspect="square"
              disabled={brandingMutation.isPending}
            />
            <div className="flex justify-end gap-2 pt-2">
              <Button
                variant="secondary"
                disabled={brandingMutation.isPending}
                onClick={() => setBrandingDialogOpen(false)}
              >
                Hủy
              </Button>
              <Button
                loading={brandingMutation.isPending}
                iconLeft={<Save className="size-4" />}
                onClick={handleSaveBranding}
              >
                Lưu hình ảnh
              </Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
