import { useState } from 'react'
import { Heart, MessageCircle, Send, Users } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import type { CommunityPost } from '@/features/community/community-types'
import { cn } from '@/lib/cn'

const KIND_LABELS = {
  STORY: 'Câu chuyện Mỹ Lan',
  RECAP: 'Khoảnh khắc & Kỷ niệm',
  CLUB: 'Nhịp đập câu lạc bộ',
  APPRECIATION: 'Lời cảm ơn',
} as const

export interface CommunityPostCardProps {
  post: CommunityPost
  currentUserName: string
  onToggleLike: (postId: string) => void
  onAddComment: (postId: string, content: string) => void
  likePending?: boolean
  commentPending?: boolean
}

export function CommunityPostCard({
  post,
  currentUserName,
  onToggleLike,
  onAddComment,
  likePending,
  commentPending,
}: CommunityPostCardProps) {
  const [commentsOpen, setCommentsOpen] = useState(false)
  const [comment, setComment] = useState('')

  return (
    <article className="overflow-hidden rounded-xl border border-border bg-surface shadow-card">
      <div className="flex items-center gap-3 p-4 sm:p-5">
        <Avatar name={post.authorName} />
        <div className="min-w-0 flex-1">
          <p className="truncate text-sm font-bold text-navy">{post.authorName}</p>
          <p className="truncate text-xs text-text-muted">
            {post.authorDepartment} · {formatRelativeDate(post.createdAt)}
          </p>
        </div>
        <span className="rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary-strong">
          {KIND_LABELS[post.kind]}
        </span>
      </div>

      {post.imageUrl &&
        (post.mediaType === 'VIDEO' ? (
          <video
            src={post.imageUrl}
            controls
            playsInline
            preload="metadata"
            className="max-h-[420px] w-full bg-black object-contain"
          >
            Trình duyệt không hỗ trợ video.
          </video>
        ) : (
          <img
            src={post.imageUrl}
            alt={`Hình ảnh cho bài viết ${post.title}`}
            width={900}
            height={500}
            loading="lazy"
            className="max-h-[420px] w-full bg-background object-cover"
          />
        ))}

      <div className="flex flex-col gap-3 p-4 sm:p-5">
        <div>
          <h2 className="font-heading text-lg font-bold leading-snug text-navy sm:text-xl">
            {post.title}
          </h2>
          <p className="mt-2 text-sm leading-relaxed text-text-muted">{post.content}</p>
        </div>

        {post.clubId && post.clubName && (
          <Link
            to={`/clubs/${post.clubId}`}
            className="inline-flex w-fit items-center gap-1.5 rounded-full bg-teal/10 px-3 py-1.5 text-xs font-bold text-teal hover:bg-teal/15"
          >
            <Users aria-hidden="true" className="size-3.5" />
            {post.clubName}
          </Link>
        )}

        <div className="flex items-center gap-2 border-t border-border pt-3">
          <button
            type="button"
            aria-pressed={post.likedByCurrentUser}
            disabled={likePending}
            onClick={() => onToggleLike(post.id)}
            className={cn(
              'inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors',
              post.likedByCurrentUser
                ? 'bg-primary/10 text-primary-strong'
                : 'text-text-muted hover:bg-background hover:text-primary-strong',
            )}
          >
            <Heart
              aria-hidden="true"
              className={cn('size-4', post.likedByCurrentUser && 'fill-current')}
            />
            {`${post.likeCount} thích`}
          </button>
          <button
            type="button"
            aria-expanded={commentsOpen}
            onClick={() => setCommentsOpen((current) => !current)}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg text-sm font-semibold text-text-muted hover:bg-background hover:text-navy"
          >
            <MessageCircle aria-hidden="true" className="size-4" />
            {`${post.commentCount} bình luận`}
          </button>
        </div>

        {commentsOpen && (
          <div className="flex flex-col gap-3 border-t border-border pt-3">
            {post.comments.length > 0 ? (
              post.comments.map((item) => (
                <div key={item.id} className="rounded-lg bg-background p-3">
                  <p className="text-xs font-bold text-navy">{item.authorName}</p>
                  <p className="mt-1 text-sm text-text-muted">{item.content}</p>
                </div>
              ))
            ) : (
              <p className="text-xs text-text-muted">Hãy mở đầu cuộc trò chuyện tích cực.</p>
            )}
            <form
              className="flex items-end gap-2"
              onSubmit={(event) => {
                event.preventDefault()
                if (!comment.trim()) return
                onAddComment(post.id, comment)
                setComment('')
              }}
            >
              <label className="sr-only" htmlFor={`comment-${post.id}`}>
                Bình luận với tư cách {currentUserName}
              </label>
              <textarea
                id={`comment-${post.id}`}
                value={comment}
                onChange={(event) => setComment(event.target.value)}
                rows={2}
                maxLength={300}
                placeholder="Viết bình luận tích cực…"
                className="min-h-11 flex-1 resize-none rounded-lg border border-border bg-background px-3 py-2 text-sm outline-none focus:border-primary"
              />
              <Button
                type="submit"
                size="sm"
                loading={commentPending}
                disabled={!comment.trim()}
                aria-label="Gửi bình luận"
                className="size-11 px-0"
              >
                <Send aria-hidden="true" className="size-4" />
              </Button>
            </form>
          </div>
        )}
      </div>
    </article>
  )
}

function formatRelativeDate(value: string): string {
  const date = new Date(value)
  return new Intl.DateTimeFormat('vi-VN', {
    timeZone: 'Asia/Ho_Chi_Minh',
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(date)
}
