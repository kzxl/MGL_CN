import { useRef, useState } from 'react'
import { BookOpen, Heart, ImagePlus, MessageSquareText, Sparkles, Users, X } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/ErrorState'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/toast-context'
import { useAuth } from '@/features/auth/AuthContext'
import { CommunityPostCard } from '@/features/community/CommunityPostCard'
import { useCommunityActions, useCommunityPosts } from '@/features/community/community-query'
import { uploadCommunityMedia } from '@/features/community/community-service'
import type { CommunityPostKind } from '@/features/community/community-types'
import { cn } from '@/lib/cn'

const MAX_MEDIA_BYTES = 25 * 1024 * 1024
const ACCEPTED_MEDIA = [
  'image/jpeg',
  'image/png',
  'image/webp',
  'video/mp4',
  'video/webm',
  'video/quicktime',
].join(',')

const FILTERS: Array<{ value: CommunityPostKind | undefined; label: string }> = [
  { value: undefined, label: 'Tất cả' },
  { value: 'STORY', label: 'Câu chuyện' },
  { value: 'RECAP', label: 'Recap' },
  { value: 'CLUB', label: 'Câu lạc bộ' },
  { value: 'APPRECIATION', label: 'Lời cảm ơn' },
]

export function CommunityPage() {
  const { user } = useAuth()
  const { toast } = useToast()
  const [filter, setFilter] = useState<CommunityPostKind | undefined>()
  const [composerOpen, setComposerOpen] = useState(false)
  const [content, setContent] = useState('')
  const [mediaFile, setMediaFile] = useState<File | null>(null)
  const [mediaPreview, setMediaPreview] = useState<string | null>(null)
  const [mediaType, setMediaType] = useState<'IMAGE' | 'VIDEO' | null>(null)
  const [uploading, setUploading] = useState(false)
  const mediaInputRef = useRef<HTMLInputElement>(null)
  const postsQuery = useCommunityPosts(filter)
  const actions = useCommunityActions()

  if (!user) return null

  const resetComposer = () => {
    if (mediaPreview?.startsWith('blob:')) URL.revokeObjectURL(mediaPreview)
    setContent('')
    setMediaFile(null)
    setMediaPreview(null)
    setMediaType(null)
    setComposerOpen(false)
  }

  const selectMedia = (file: File | undefined) => {
    if (!file) return
    if (!ACCEPTED_MEDIA.split(',').includes(file.type)) {
      toast('Chỉ hỗ trợ ảnh JPEG/PNG/WebP hoặc video MP4/WebM/MOV.', { variant: 'error' })
      return
    }
    if (file.size > MAX_MEDIA_BYTES) {
      toast('Ảnh/video tối đa 25 MB.', { variant: 'error' })
      return
    }
    if (mediaPreview?.startsWith('blob:')) URL.revokeObjectURL(mediaPreview)
    setMediaFile(file)
    setMediaType(file.type.startsWith('video/') ? 'VIDEO' : 'IMAGE')
    setMediaPreview(URL.createObjectURL(file))
  }

  async function publishPost() {
    if (!user || !content.trim()) return
    setUploading(true)
    try {
      const uploaded = mediaFile ? await uploadCommunityMedia(mediaFile) : null
      await actions.createPost.mutateAsync({
        authorName: user.fullName,
        authorDepartment: user.department,
        content: content.trim(),
        ...(uploaded ? { mediaUrl: uploaded.url, mediaType: uploaded.mediaType } : {}),
      })
      resetComposer()
      setFilter(undefined)
      toast('Đã đăng bài lên cộng đồng.', { variant: 'success' })
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Không thể đăng bài viết.', {
        variant: 'error',
      })
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="flex flex-col gap-6">
      <section className="relative overflow-hidden rounded-xl bg-gradient-to-br from-primary-strong via-primary to-[#ef786c] px-5 py-7 text-white shadow-card sm:px-8 sm:py-9">
        <div
          aria-hidden="true"
          className="absolute -right-16 -top-20 size-56 rounded-full border-[36px] border-white/10"
        />
        <div className="relative max-w-2xl">
          <span className="inline-flex items-center gap-2 rounded-full bg-white/15 px-3 py-1 text-xs font-bold uppercase tracking-wide">
            <Sparkles aria-hidden="true" className="size-3.5" /> Tuần lễ Văn hóa Mỹ Lan
          </span>
          <h1 className="mt-4 font-heading text-3xl font-bold sm:text-4xl">Cộng đồng & Kỷ niệm</h1>
          <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">
            Nơi lưu giữ hành trình, khoảnh khắc đẹp và những lời cảm ơn chân thành giữa đồng nghiệp
            Mỹ Lan.
          </p>
          <div className="mt-5 flex flex-wrap gap-3">
            <Button
              variant="secondary"
              className="border-white bg-white text-primary-strong hover:bg-white/90 hover:text-primary-strong"
              onClick={() => setFilter('APPRECIATION')}
            >
              <Heart aria-hidden="true" className="size-4" /> Gửi lời cảm ơn
            </Button>
            <Button
              variant="ghost"
              className="bg-navy/80 text-white hover:bg-navy hover:text-white"
              onClick={() => setComposerOpen(true)}
            >
              <MessageSquareText aria-hidden="true" className="size-4" /> Đăng bài viết
            </Button>
          </div>
        </div>
      </section>

      <div className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex min-w-0 flex-col gap-4">
          <section className="rounded-xl border border-border bg-surface p-4 shadow-card">
            <div className="flex gap-3">
              <Avatar name={user.fullName} />
              <button
                type="button"
                onClick={() => setComposerOpen(true)}
                className="min-h-11 flex-1 rounded-full bg-background px-4 text-left text-sm text-text-muted hover:bg-border/60"
              >
                Chia sẻ một khoảnh khắc với đồng nghiệp…
              </button>
            </div>
            {composerOpen && (
              <form
                className="mt-4 flex flex-col gap-3 border-t border-border pt-4"
                onSubmit={(event) => {
                  event.preventDefault()
                  void publishPost()
                }}
              >
                <label
                  htmlFor="community-post"
                  className="font-heading text-sm font-bold text-navy"
                >
                  Tạo bài viết mới
                </label>
                <textarea
                  id="community-post"
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  rows={4}
                  maxLength={1000}
                  autoFocus
                  placeholder="Bạn đang nghĩ gì?"
                  className="resize-none rounded-lg border border-border bg-background px-4 py-3 text-sm outline-none focus:border-primary"
                />
                {mediaPreview && (
                  <div className="relative overflow-hidden rounded-lg border border-border bg-background">
                    {mediaType === 'VIDEO' ? (
                      <video src={mediaPreview} controls className="max-h-80 w-full bg-black" />
                    ) : (
                      <img
                        src={mediaPreview}
                        alt="Xem trước nội dung đính kèm"
                        className="max-h-80 w-full object-cover"
                      />
                    )}
                    <button
                      type="button"
                      aria-label="Xóa ảnh/video đính kèm"
                      onClick={() => {
                        if (mediaPreview.startsWith('blob:')) URL.revokeObjectURL(mediaPreview)
                        setMediaFile(null)
                        setMediaPreview(null)
                        setMediaType(null)
                        if (mediaInputRef.current) mediaInputRef.current.value = ''
                      }}
                      className="absolute right-2 top-2 inline-flex size-9 items-center justify-center rounded-full bg-navy/70 text-white hover:bg-navy"
                    >
                      <X aria-hidden="true" className="size-4" />
                    </button>
                  </div>
                )}
                <input
                  ref={mediaInputRef}
                  type="file"
                  accept={ACCEPTED_MEDIA}
                  className="sr-only"
                  aria-label="Chọn ảnh hoặc video đính kèm"
                  onChange={(event) => {
                    selectMedia(event.target.files?.[0])
                    event.target.value = ''
                  }}
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <button
                    type="button"
                    onClick={() => mediaInputRef.current?.click()}
                    className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-semibold text-text-muted hover:text-navy"
                  >
                    <ImagePlus aria-hidden="true" className="size-4" />
                    Ảnh / Video
                  </button>
                  <span className="text-xs text-text-muted">
                    Tối đa 25 MB · JPG, PNG, WebP, MP4, WebM, MOV
                  </span>
                  <div className="flex gap-2">
                    <Button size="sm" variant="ghost" onClick={resetComposer}>
                      Hủy
                    </Button>
                    <Button
                      size="sm"
                      type="submit"
                      loading={uploading || actions.createPost.isPending}
                      disabled={!content.trim()}
                    >
                      Đăng bài
                    </Button>
                  </div>
                </div>
              </form>
            )}
          </section>

          <nav aria-label="Lọc bài viết cộng đồng" className="flex gap-2 overflow-x-auto pb-1">
            {FILTERS.map((item) => (
              <button
                key={item.label}
                type="button"
                aria-pressed={filter === item.value}
                onClick={() => setFilter(item.value)}
                className={cn(
                  'min-h-10 shrink-0 rounded-full px-4 text-sm font-semibold',
                  filter === item.value
                    ? 'bg-primary text-white'
                    : 'border border-border bg-surface text-text-muted hover:text-navy',
                )}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {postsQuery.isLoading && <FeedSkeleton />}
          {postsQuery.isError && (
            <ErrorState
              title="Không tải được cộng đồng"
              description="Vui lòng thử lại sau."
              onRetry={() => void postsQuery.refetch()}
            />
          )}
          {postsQuery.data?.map((post) => (
            <CommunityPostCard
              key={post.id}
              post={post}
              currentUserName={user.fullName}
              likePending={actions.toggleLike.isPending}
              commentPending={actions.addComment.isPending}
              onToggleLike={(postId) => actions.toggleLike.mutate(postId)}
              onAddComment={(postId, comment) =>
                actions.addComment.mutate({ postId, authorName: user.fullName, content: comment })
              }
            />
          ))}
        </div>

        <aside className="hidden flex-col gap-4 xl:flex">
          <div className="rounded-xl border border-border bg-surface p-5 shadow-card">
            <h2 className="font-heading text-lg font-bold text-navy">Khám phá cộng đồng</h2>
            <p className="mt-1 text-sm text-text-muted">
              Tìm hội nhóm phù hợp với sở thích và kết nối đồng nghiệp.
            </p>
            <Link
              to="/clubs"
              className="mt-4 inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-lg bg-navy px-4 text-sm font-bold text-white hover:bg-navy/90"
            >
              <Users aria-hidden="true" className="size-4" /> Khám phá câu lạc bộ
            </Link>
          </div>
          <div className="rounded-xl border border-border bg-surface p-5 shadow-card">
            <BookOpen aria-hidden="true" className="size-7 text-teal" />
            <h2 className="mt-3 font-heading text-lg font-bold text-navy">Quy tắc cộng đồng</h2>
            <ul className="mt-3 space-y-2 text-sm text-text-muted">
              <li>Tôn trọng và trao đổi xây dựng.</li>
              <li>Không chia sẻ dữ liệu nội bộ nhạy cảm.</li>
              <li>Lan tỏa câu chuyện thật và năng lượng tích cực.</li>
            </ul>
          </div>
        </aside>
      </div>
    </div>
  )
}

function FeedSkeleton() {
  return (
    <div role="status" aria-label="Đang tải bài viết" className="space-y-4">
      <Skeleton className="h-72 rounded-xl" />
      <Skeleton className="h-64 rounded-xl" />
    </div>
  )
}
