import { Fragment, useState, type ReactNode } from 'react'
import { ChevronRight, Heart, MessageCircle, Pencil, Send, Trash2, Users, ZoomIn } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent } from '@/components/ui/Dialog'
import { ImageLightbox, type LightboxImage } from '@/components/ui/ImageLightbox'
import type { CommunityPost, CommunityReaction } from '@/features/community/community-types'
import { cn } from '@/lib/cn'

const REACTION_OPTIONS: Array<{
  key: CommunityReaction
  emoji: string
  label: string
  activeClass: string
}> = [
  { key: 'LIKE', emoji: '👍', label: 'Thích', activeClass: 'bg-sky-50 text-sky-700' },
  { key: 'LOVE', emoji: '❤️', label: 'Yêu thích', activeClass: 'bg-primary/10 text-primary-strong' },
  { key: 'HAHA', emoji: '😂', label: 'Haha', activeClass: 'bg-amber-50 text-amber-700' },
  { key: 'WOW', emoji: '😮', label: 'Wow', activeClass: 'bg-purple-50 text-purple-700' },
  { key: 'CLAP', emoji: '👏', label: 'Tuyệt vời', activeClass: 'bg-emerald-50 text-emerald-700' },
  { key: 'FIRE', emoji: '🔥', label: 'Cháy quá', activeClass: 'bg-orange-50 text-orange-700' },
]

const KIND_LABELS = {
  STORY: 'Câu chuyện Mỹ Lan',
  RECAP: 'Khoảnh khắc & Kỷ niệm',
  CLUB: 'Nhịp đập câu lạc bộ',
  APPRECIATION: 'Lời cảm ơn',
} as const

export interface CommunityPostCardProps {
  post: CommunityPost
  currentUserName: string
  canEdit?: boolean
  canDelete?: boolean
  onEdit?: (post: CommunityPost) => void
  onDelete?: (postId: string) => void
  onToggleLike: (postId: string, reaction?: CommunityReaction) => void
  onAddComment: (postId: string, content: string) => void
  likePending?: boolean
  commentPending?: boolean
  deletePending?: boolean
}

export function CommunityPostCard({
  post,
  currentUserName,
  canEdit = false,
  canDelete = false,
  onEdit,
  onDelete,
  onToggleLike,
  onAddComment,
  likePending,
  commentPending,
  deletePending,
}: CommunityPostCardProps) {
  const [commentsOpen, setCommentsOpen] = useState(false)
  const [comment, setComment] = useState('')
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [pickerOpen, setPickerOpen] = useState(false)
  const [lightboxImage, setLightboxImage] = useState<LightboxImage | null>(null)

  const activeReaction = REACTION_OPTIONS.find(
    (item) => item.key === (post.myReaction ?? (post.likedByCurrentUser ? 'LOVE' : null)),
  )
  const topReactions = REACTION_OPTIONS.filter(
    (item) => (post.reactions?.[item.key] ?? 0) > 0,
  ).sort((a, b) => (post.reactions?.[b.key] ?? 0) - (post.reactions?.[a.key] ?? 0))

  const authorProfileLink = post.authorUserId ? `/profile/${post.authorUserId}` : null

  return (
    <article className="overflow-hidden rounded-xl border border-border bg-surface shadow-card">
      <div className="flex items-start justify-between gap-3 p-4 sm:p-5">
        <div className="flex min-w-0 flex-1 items-center gap-3">
          {authorProfileLink ? (
            <Link
              to={authorProfileLink}
              className="shrink-0 transition-opacity hover:opacity-90"
              title={`Xem hồ sơ của ${post.authorName}`}
            >
              <Avatar src={post.authorAvatarUrl} name={post.authorName} />
            </Link>
          ) : (
            <Avatar src={post.authorAvatarUrl} name={post.authorName} />
          )}
          <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-x-1.5 gap-y-1">
              {authorProfileLink ? (
                <Link
                  to={authorProfileLink}
                  className="truncate text-sm font-bold text-navy transition-colors hover:text-primary"
                  title={`Xem hồ sơ của ${post.authorName}`}
                >
                  {post.authorName}
                </Link>
              ) : (
                <span className="truncate text-sm font-bold text-navy">{post.authorName}</span>
              )}
              {post.clubId && post.clubName && (
                <>
                  <ChevronRight aria-hidden="true" className="size-3.5 shrink-0 text-text-muted" />
                  <Link
                    to={`/clubs/${post.clubId}`}
                    className="inline-flex max-w-full items-center gap-1 rounded-full bg-teal/10 px-2.5 py-0.5 text-xs font-bold text-teal transition-colors hover:bg-teal/15"
                    title={`Đi tới trang CLB ${post.clubName}`}
                  >
                    <Users aria-hidden="true" className="size-3 shrink-0" />
                    <span className="truncate">{post.clubName}</span>
                  </Link>
                </>
              )}
            </div>
            <p className="mt-0.5 truncate text-xs text-text-muted">
              {post.authorDepartment} · {formatRelativeDate(post.createdAt)}
            </p>
          </div>
        </div>
        <div className="flex shrink-0 items-center gap-1">
          <span className="max-w-[170px] truncate rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary-strong">
            {(KIND_LABELS as Record<string, string>)[post.kind] ?? post.kind}
          </span>
          {canEdit && (
            <button
              type="button"
              aria-label={`Sửa bài viết của ${post.authorName}`}
              title="Sửa bài viết"
              onClick={() => onEdit?.(post)}
              className="inline-flex size-9 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-primary/10 hover:text-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <Pencil aria-hidden="true" className="size-4" />
            </button>
          )}
          {canDelete && (
            <button
              type="button"
              aria-label={`Xóa bài viết của ${post.authorName}`}
              title="Xóa bài viết"
              onClick={() => setDeleteOpen(true)}
              className="inline-flex size-9 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-error/10 hover:text-error focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-error"
            >
              <Trash2 aria-hidden="true" className="size-4" />
            </button>
          )}
        </div>
      </div>

      {post.imageUrl &&
        (post.mediaType === 'VIDEO' ? (
          <div className="group relative bg-black">
            <video
              src={post.imageUrl}
              controls
              playsInline
              preload="metadata"
              className="max-h-[420px] w-full bg-black object-contain"
            >
              Trình duyệt không hỗ trợ video.
            </video>
            <button
              type="button"
              onClick={() =>
                setLightboxImage({
                  src: post.imageUrl!,
                  title: post.title,
                  subtitle: `${post.authorName} · ${post.authorDepartment}`,
                  mediaType: 'VIDEO',
                })
              }
              title="Phóng to video (nhấn Esc để thoát)"
              className="absolute right-3 top-3 inline-flex items-center gap-1 rounded-full bg-navy/80 px-3 py-1.5 text-xs font-semibold text-white opacity-90 shadow-md backdrop-blur-xs transition-opacity hover:opacity-100"
            >
              <ZoomIn aria-hidden="true" className="size-3.5" /> Phóng to
            </button>
          </div>
        ) : (
          <div
            onClick={() =>
              setLightboxImage({
                src: post.imageUrl!,
                title: post.title,
                subtitle: `${post.authorName} · ${post.authorDepartment}`,
              })
            }
            className="group relative flex cursor-pointer items-center justify-center overflow-hidden border-y border-border/60 bg-navy/[0.04]"
            title="Nhấn để xem ảnh phóng to"
          >
            <img
              src={post.imageUrl}
              alt={`Hình ảnh cho bài viết ${post.title}`}
              loading="lazy"
              className="max-h-[520px] w-full object-contain transition-transform duration-300 group-hover:scale-[1.01]"
            />
            <div className="absolute inset-0 flex items-center justify-center bg-navy/20 opacity-0 transition-opacity group-hover:opacity-100">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-navy/80 px-3.5 py-1.5 text-xs font-semibold text-white backdrop-blur-sm shadow-md">
                <ZoomIn className="size-3.5" /> Bấm để xem ảnh phóng to
              </span>
            </div>
          </div>
        ))}

      <div className="flex flex-col gap-3 p-4 sm:p-5">
        {(() => {
          const { displayTitle, displayBody } = splitLeadingHeading(post.title, post.content)
          return (
            <div>
              <h2 className="font-heading text-lg font-bold leading-snug text-navy sm:text-xl">
                {displayTitle}
              </h2>
              <FormattedPostContent content={displayBody} />
            </div>
          )
        })()}

        {post.likeCount > 0 && topReactions.length > 0 && (
          <div className="flex items-center gap-1.5 text-xs text-text-muted">
            <span className="inline-flex items-center -space-x-1">
              {topReactions.slice(0, 4).map((r) => (
                <span
                  key={r.key}
                  title={`${r.label}: ${post.reactions?.[r.key] ?? 0}`}
                  className="inline-flex size-5 items-center justify-center rounded-full bg-surface text-sm shadow-2xs ring-1 ring-border"
                >
                  {r.emoji}
                </span>
              ))}
            </span>
            <span className="font-semibold text-navy">{post.likeCount}</span>
            <span>lượt tương tác</span>
          </div>
        )}

        <div className="flex items-center gap-2 border-t border-border pt-3">
          <div
            className="relative flex-1"
            onMouseEnter={() => setPickerOpen(true)}
            onMouseLeave={() => setPickerOpen(false)}
          >
            {pickerOpen && (
              <div className="absolute bottom-full left-1/2 z-30 -translate-x-1/2 pb-2">
                <div
                  role="toolbar"
                  aria-label="Chọn biểu tượng cảm xúc"
                  className="flex items-center gap-1 rounded-full border border-border bg-surface px-2 py-1.5 shadow-overlay"
                >
                  {REACTION_OPTIONS.map((item) => {
                    const isSelected = activeReaction?.key === item.key
                    return (
                      <button
                        key={item.key}
                        type="button"
                        disabled={likePending}
                        title={item.label}
                        aria-label={item.label}
                        onClick={() => {
                          onToggleLike(post.id, item.key)
                          setPickerOpen(false)
                        }}
                        className={cn(
                          'flex size-10 items-center justify-center rounded-full text-xl transition-transform hover:scale-125 hover:bg-background',
                          isSelected && 'scale-110 bg-primary/10 ring-2 ring-primary/40',
                        )}
                      >
                        {item.emoji}
                      </button>
                    )
                  })}
                </div>
              </div>
            )}

            <button
              type="button"
              aria-pressed={Boolean(activeReaction)}
              disabled={likePending}
              onClick={() => onToggleLike(post.id)}
              className={cn(
                'inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg text-sm font-semibold transition-colors',
                activeReaction
                  ? activeReaction.activeClass
                  : 'text-text-muted hover:bg-background hover:text-primary-strong',
              )}
            >
              {activeReaction ? (
                <>
                  <span className="text-base leading-none">{activeReaction.emoji}</span>
                  <span>
                    {activeReaction.label}
                    {post.likeCount > 0 ? ` (${post.likeCount})` : ''}
                  </span>
                </>
              ) : (
                <>
                  <Heart aria-hidden="true" className="size-4" />
                  <span>{post.likeCount > 0 ? `${post.likeCount} tương tác` : 'Thích'}</span>
                </>
              )}
            </button>
          </div>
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

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent
          title="Xóa bài viết?"
          description={`Bài viết của ${post.authorName} sẽ bị xóa khỏi cộng đồng. Thao tác này không thể hoàn tác.`}
        >
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
              Hủy
            </Button>
            <Button
              variant="danger"
              loading={deletePending}
              onClick={() => {
                setDeleteOpen(false)
                onDelete?.(post.id)
              }}
            >
              Xóa bài viết
            </Button>
          </div>
        </DialogContent>
      </Dialog>

      <ImageLightbox image={lightboxImage} onClose={() => setLightboxImage(null)} />
    </article>
  )
}

function splitLeadingHeading(
  title: string,
  content: string,
): { displayTitle: string; displayBody: string } {
  const isGenericTitle =
    !title.trim() || title.trim().toLowerCase() === 'chia sẻ từ đồng nghiệp'
  const lines = content.split(/\r?\n/)
  const firstLine = lines[0]?.trim() ?? ''
  const headingMatch = firstLine.match(/^#{1,3}\s+(.+)$/)
  if (isGenericTitle && headingMatch) {
    return {
      displayTitle: headingMatch[1].trim(),
      displayBody: lines.slice(1).join('\n').trimStart(),
    }
  }
  return { displayTitle: title, displayBody: content }
}

function renderInlineMarkdown(text: string): ReactNode[] {
  const tokens = text.split(/(\*\*[^*]+\*\*|`[^`]+`|#[\p{L}\p{N}_]+)/gu)
  return tokens.map((token, idx) => {
    if (!token) return null
    if (token.startsWith('**') && token.endsWith('**') && token.length > 4) {
      return (
        <strong key={idx} className="font-bold text-navy">
          {token.slice(2, -2)}
        </strong>
      )
    }
    if (token.startsWith('`') && token.endsWith('`') && token.length > 2) {
      return (
        <code
          key={idx}
          className="rounded bg-background px-1.5 py-0.5 font-mono text-xs font-semibold text-navy"
        >
          {token.slice(1, -1)}
        </code>
      )
    }
    if (/^#[\p{L}\p{N}_]+$/u.test(token)) {
      return (
        <span key={idx} className="inline-block font-semibold text-primary-strong">
          {token}
        </span>
      )
    }
    return <Fragment key={idx}>{token}</Fragment>
  })
}

function FormattedPostContent({ content }: { content: string }) {
  const lines = content.split(/\r?\n/)
  const blocks: ReactNode[] = []
  let bulletBuffer: string[] = []

  const flushBullets = (keyPrefix: string) => {
    if (bulletBuffer.length === 0) return
    const items = bulletBuffer
    bulletBuffer = []
    blocks.push(
      <ul
        key={`${keyPrefix}-ul`}
        className="list-disc space-y-1 pl-5 text-sm leading-relaxed text-text"
      >
        {items.map((item, i) => (
          <li key={i}>{renderInlineMarkdown(item)}</li>
        ))}
      </ul>,
    )
  }

  lines.forEach((rawLine, index) => {
    const trimmed = rawLine.trim()
    if (!trimmed) {
      flushBullets(`line-${index}`)
      return
    }
    const bulletMatch = trimmed.match(/^[-•*]\s+(.+)$/)
    if (bulletMatch) {
      bulletBuffer.push(bulletMatch[1])
      return
    }
    flushBullets(`line-${index}`)
    const headingMatch = trimmed.match(/^#{1,3}\s+(.+)$/)
    if (headingMatch) {
      blocks.push(
        <h3 key={`h-${index}`} className="pt-1 font-heading text-base font-bold text-navy">
          {renderInlineMarkdown(headingMatch[1])}
        </h3>,
      )
      return
    }
    blocks.push(
      <p key={`p-${index}`} className="text-sm leading-relaxed text-text">
        {renderInlineMarkdown(trimmed)}
      </p>,
    )
  })
  flushBullets('end')

  return <div className="mt-2.5 space-y-2">{blocks}</div>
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
