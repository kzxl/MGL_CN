import {
  CalendarDays,
  CalendarPlus,
  Check,
  ChevronLeft,
  MapPin,
  ShieldCheck,
  Users,
} from 'lucide-react'
import { Link, useParams } from 'react-router-dom'

import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/toast-context'
import { useAuth } from '@/features/auth/AuthContext'
import { useClub, useToggleClubMembership } from '@/features/clubs/club-query'
import { CLUB_CATEGORY_LABELS } from '@/features/clubs/mock-clubs-data'
import { CommunityPostCard } from '@/features/community/CommunityPostCard'
import { useCommunityActions, useCommunityPosts } from '@/features/community/community-query'

export function ClubDetailPage() {
  const { clubId } = useParams()
  const { user } = useAuth()
  const { toast } = useToast()
  const clubQuery = useClub(clubId)
  const membership = useToggleClubMembership()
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
  const clubPosts = postsQuery.data?.filter((post) => post.clubId === club.id) ?? []
  const canManageClub = user.roles.includes('CLUB_LEADER') && club.leaderUserId === user.id

  return (
    <div className="flex flex-col gap-6">
      <Link
        to="/clubs"
        className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-text-muted hover:text-primary-strong"
      >
        <ChevronLeft aria-hidden="true" className="size-4" /> Câu lạc bộ
      </Link>
      <section className="overflow-hidden rounded-xl border border-border bg-surface shadow-card">
        <div className="relative h-52 bg-background sm:h-72">
          <img
            src={club.imageUrl}
            alt={`Ảnh bìa ${club.name}`}
            className="size-full object-cover"
          />
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-gradient-to-t from-navy/90 via-navy/20 to-transparent"
          />
          <span className="absolute right-4 top-4 inline-flex items-center gap-1.5 rounded-full bg-surface/90 px-3 py-1.5 text-xs font-bold text-teal">
            <ShieldCheck aria-hidden="true" className="size-4" /> CLB chính thức
          </span>
          <div className="absolute inset-x-0 bottom-0 p-5 text-white sm:p-7">
            <p className="text-xs font-bold uppercase tracking-wide text-white/75">
              {CLUB_CATEGORY_LABELS[club.category]}
            </p>
            <h1 className="mt-1 font-heading text-3xl font-bold sm:text-4xl">{club.name}</h1>
            <p className="mt-2 max-w-2xl text-sm text-white/85 sm:text-base">{club.tagline}</p>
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
            {canManageClub && (
              <Link
                to={`/my-club?club=${club.id}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg border-[1.5px] border-primary bg-primary/5 px-4 text-sm font-bold text-primary-strong transition-colors hover:bg-primary/10 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <CalendarPlus aria-hidden="true" className="size-4" />
                Tạo lịch thi đấu
              </Link>
            )}
            <Button
              loading={membership.isPending}
              variant={club.isJoined ? 'secondary' : 'primary'}
              onClick={() =>
                membership.mutate(club.id, {
                  onSuccess: (updated) =>
                    toast(
                      updated.isJoined ? `Đã tham gia ${updated.name}.` : `Đã rời ${updated.name}.`,
                      { variant: updated.isJoined ? 'success' : 'info' },
                    ),
                })
              }
            >
              {club.isJoined && <Check aria-hidden="true" className="size-4" />}
              {club.isJoined ? 'Đang tham gia' : 'Tham gia câu lạc bộ'}
            </Button>
          </div>
        </div>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-6">
          <section className="rounded-xl border border-border bg-surface p-5 shadow-card sm:p-6">
            <h2 className="font-heading text-xl font-bold text-navy">
              Về chúng tôi & Tinh thần CLB
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-text-muted">{club.description}</p>
            <div className="mt-5 grid gap-3 sm:grid-cols-3">
              {['Nuôi dưỡng tâm hồn', 'Chia sẻ cởi mở', 'Trà đàm thư thái'].map((value) => (
                <div key={value} className="rounded-lg bg-background p-4">
                  <Check aria-hidden="true" className="size-5 text-teal" />
                  <p className="mt-2 text-sm font-bold text-navy">{value}</p>
                </div>
              ))}
            </div>
          </section>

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
                  onToggleLike={(postId) => communityActions.toggleLike.mutate(postId)}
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
            <p className="mt-3 text-sm font-bold text-text">{club.leaderName}</p>
            <p className="text-xs text-text-muted">Chủ nhiệm câu lạc bộ</p>
          </section>
          <section className="rounded-xl border border-primary/20 bg-primary/5 p-5">
            <h2 className="font-heading text-lg font-bold text-navy">Quyền lợi & Gia nhập</h2>
            <p className="mt-2 text-sm leading-relaxed text-text-muted">
              Tham gia miễn phí, nhận thông báo lịch sinh hoạt và đóng góp ý tưởng cho hoạt động
              CLB.
            </p>
          </section>
        </aside>
      </div>
    </div>
  )
}
