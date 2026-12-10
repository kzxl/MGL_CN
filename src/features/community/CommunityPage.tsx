import { useEffect, useRef, useState } from 'react'
import { BookOpen, Heart, ImagePlus, MessageSquareText, Sparkles, Users, X } from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'

import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/ErrorState'
import { ImageLightbox, type LightboxImage } from '@/components/ui/ImageLightbox'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/toast-context'
import { useAuth } from '@/features/auth/AuthContext'
import { useClubs } from '@/features/clubs/club-query'
import { CommunityPostCard } from '@/features/community/CommunityPostCard'
import { useCommunityActions, useCommunityPosts } from '@/features/community/community-query'
import { uploadCommunityMedia } from '@/features/community/community-service'
import type { CommunityPost, CommunityPostKind } from '@/features/community/community-types'
import { GamificationLeaderboard } from '@/features/engagement/GamificationLeaderboard'
import { SendAppreciationDialog } from '@/features/engagement/SendAppreciationDialog'
import { extractPastedImageFile } from '@/lib/clipboard-image'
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

const STANDARD_POST_KINDS = new Set(['STORY', 'RECAP', 'CLUB', 'APPRECIATION'])

const FILTERS: Array<{ value: CommunityPostKind | undefined; label: string }> = [
  { value: undefined, label: 'Tất cả' },
  { value: 'STORY', label: 'Câu chuyện' },
  { value: 'RECAP', label: 'Khoảnh khắc' },
  { value: 'CLUB', label: 'Câu lạc bộ' },
  { value: 'APPRECIATION', label: 'Lời cảm ơn' },
  { value: 'OTHER', label: 'Chủ đề khác' },
]

export function CommunityPage() {
  const { user } = useAuth()
  const { toast } = useToast()
  const [searchParams, setSearchParams] = useSearchParams()
  const [filter, setFilter] = useState<CommunityPostKind | undefined>()
  const [composerOpen, setComposerOpen] = useState(() => searchParams.get('compose') === '1')
  const [thanksOpen, setThanksOpen] = useState(false)
  const [editingPost, setEditingPost] = useState<CommunityPost | null>(null)
  const [title, setTitle] = useState('')
  const [postKind, setPostKind] = useState<string>('STORY')
  const [customKind, setCustomKind] = useState('')
  const [selectedClubId, setSelectedClubId] = useState('')
  const [content, setContent] = useState('')
  const [mediaFile, setMediaFile] = useState<File | null>(null)
  const [mediaPreview, setMediaPreview] = useState<string | null>(null)
  const [mediaType, setMediaType] = useState<'IMAGE' | 'VIDEO' | null>(null)
  const [uploading, setUploading] = useState(false)
  const [lightboxImage, setLightboxImage] = useState<LightboxImage | null>(null)
  const mediaInputRef = useRef<HTMLInputElement>(null)
  const composerRef = useRef<HTMLElement>(null)
  const postsQuery = useCommunityPosts(filter)
  const clubsQuery = useClubs({ q: '', category: '', joinedOnly: false })
  const actions = useCommunityActions()

  useEffect(() => {
    if (searchParams.get('compose') !== '1') return
    setComposerOpen(true)
    const next = new URLSearchParams(searchParams)
    next.delete('compose')
    setSearchParams(next, { replace: true })
    window.setTimeout(() => {
      composerRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
    }, 80)
  }, [searchParams, setSearchParams])

  if (!user) return null

  const canModerate = user.roles.some((role) => role === 'ADMIN' || role === 'HR')
  const availableClubs = clubsQuery.data ?? []

  const resetComposer = () => {
    if (mediaPreview?.startsWith('blob:')) URL.revokeObjectURL(mediaPreview)
    setTitle('')
    setPostKind('STORY')
    setCustomKind('')
    setSelectedClubId('')
    setContent('')
    setMediaFile(null)
    setMediaPreview(null)
    setMediaType(null)
    setEditingPost(null)
    setComposerOpen(false)
    if (mediaInputRef.current) mediaInputRef.current.value = ''
  }

  const startNewPost = () => {
    if (editingPost) resetComposer()
    setComposerOpen(true)
  }

  const startEditing = (post: CommunityPost) => {
    if (mediaPreview?.startsWith('blob:')) URL.revokeObjectURL(mediaPreview)
    setEditingPost(post)
    setTitle(post.title === 'Chia sẻ từ đồng nghiệp' ? '' : post.title)
    if (STANDARD_POST_KINDS.has(post.kind)) {
      setPostKind(post.kind)
      setCustomKind('')
    } else {
      setPostKind('OTHER')
      setCustomKind(post.kind)
    }
    setSelectedClubId(post.clubId ?? '')
    setContent(post.content)
    setMediaFile(null)
    setMediaPreview(post.imageUrl ?? null)
    setMediaType(post.imageUrl ? (post.mediaType ?? null) : null)
    setComposerOpen(true)
    if (mediaInputRef.current) mediaInputRef.current.value = ''
    composerRef.current?.scrollIntoView?.({ behavior: 'smooth', block: 'start' })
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
    const resolvedKind = postKind === 'OTHER' ? customKind.trim() : postKind
    if (postKind === 'OTHER' && resolvedKind.length < 2) {
      toast('Vui lòng nhập tên chủ đề bài viết (ít nhất 2 ký tự).', { variant: 'error' })
      return
    }
    setUploading(true)
    try {
      const uploaded = mediaFile ? await uploadCommunityMedia(mediaFile) : null
      if (editingPost) {
        await actions.updatePost.mutateAsync({
          postId: editingPost.id,
          title: title.trim() || undefined,
          kind: resolvedKind,
          clubId: selectedClubId || null,
          content: content.trim(),
          mediaUrl: uploaded?.url ?? mediaPreview ?? null,
        })
        resetComposer()
        toast('Đã cập nhật bài viết.', { variant: 'success' })
        return
      }
      await actions.createPost.mutateAsync({
        authorName: user.fullName,
        authorDepartment: user.department,
        authorUserId: user.id,
        ...(user.avatarUrl ? { authorAvatarUrl: user.avatarUrl } : {}),
        ...(title.trim() ? { title: title.trim() } : {}),
        kind: resolvedKind,
        ...(selectedClubId ? { clubId: selectedClubId } : {}),
        content: content.trim(),
        ...(uploaded ? { mediaUrl: uploaded.url, mediaType: uploaded.mediaType } : {}),
      })
      resetComposer()
      setFilter(undefined)
      toast('Đã đăng bài lên cộng đồng.', { variant: 'success' })
    } catch (error) {
      toast(
        error instanceof Error
          ? error.message
          : editingPost
            ? 'Không thể cập nhật bài viết.'
            : 'Không thể đăng bài viết.',
        { variant: 'error' },
      )
    } finally {
      setUploading(false)
    }
  }

  return (
    <div className="flex flex-col gap-5">
      <section className="relative overflow-hidden rounded-xl bg-gradient-to-br from-primary-strong via-primary to-[#ef786c] px-5 py-5 text-white shadow-card sm:px-6 sm:py-6">
        <div
          aria-hidden="true"
          className="absolute -right-16 -top-20 size-52 rounded-full border-[32px] border-white/10"
        />
        <div className="relative flex flex-col justify-between gap-4 md:flex-row md:items-center">
          <div className="max-w-2xl">
            <span className="inline-flex items-center gap-1.5 rounded-full bg-white/15 px-3 py-0.5 text-[11px] font-bold uppercase tracking-wide">
              <Sparkles aria-hidden="true" className="size-3.5" /> Tuần lễ Văn hóa Mỹ Lan
            </span>
            <h1 className="mt-2 font-heading text-2xl font-bold sm:text-3xl">
              Cộng đồng &amp; Kỷ niệm
            </h1>
            <p className="mt-1 text-sm text-white/85">
              Nơi lưu giữ hành trình, khoảnh khắc đẹp và những lời cảm ơn chân thành giữa đồng
              nghiệp Mỹ Lan.
            </p>
          </div>
          <div className="flex shrink-0 flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={() => setThanksOpen(true)}
              className="inline-flex min-h-10 items-center justify-center gap-2 rounded-lg border-[1.5px] border-white bg-white px-4 text-sm font-semibold text-primary-strong transition-colors hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <Heart aria-hidden="true" className="size-4" /> Gửi lời cảm ơn
            </button>
            <Button
              variant="ghost"
              className="min-h-10 bg-navy/85 px-4 text-white hover:bg-navy hover:text-white"
              onClick={startNewPost}
            >
              <MessageSquareText aria-hidden="true" className="size-4" /> Đăng bài viết
            </Button>
          </div>
        </div>
      </section>

      <div className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
        <div className="flex min-w-0 flex-col gap-4">
          <section
            ref={composerRef}
            className="scroll-mt-24 rounded-xl border border-border bg-surface p-4 shadow-card"
          >
            <div className="flex gap-3">
              <Avatar
                src={user.avatarUrl}
                name={user.fullName}
                className="ring-2 ring-primary/10"
              />
              <button
                type="button"
                onClick={startNewPost}
                className="flex min-h-11 flex-1 items-center justify-between gap-3 rounded-full bg-background pl-4 pr-2 text-left text-sm text-text-muted transition-colors hover:bg-border/60"
              >
                <span className="truncate">Chia sẻ một khoảnh khắc với đồng nghiệp…</span>
                <span className="inline-flex size-8 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                  <ImagePlus aria-hidden="true" className="size-4" />
                </span>
              </button>
            </div>
            {composerOpen && (
              <form
                className="mt-4 flex flex-col gap-3 border-t border-border pt-4"
                onPaste={(event) => {
                  const file = extractPastedImageFile(event)
                  if (!file) return
                  event.preventDefault()
                  selectMedia(file)
                  toast('Đã dán ảnh từ clipboard.', { variant: 'info' })
                }}
                onSubmit={(event) => {
                  event.preventDefault()
                  void publishPost()
                }}
              >
                <label
                  htmlFor="community-post-title"
                  className="font-heading text-sm font-bold text-navy"
                >
                  {editingPost ? 'Chỉnh sửa bài viết' : 'Tạo bài viết mới'}
                </label>
                <div className="grid gap-3 sm:grid-cols-2">
                  <div>
                    <label
                      htmlFor="community-post-kind"
                      className="mb-1 block text-xs font-semibold text-text-muted"
                    >
                      Chủ đề bài viết
                    </label>
                    <select
                      id="community-post-kind"
                      value={postKind}
                      onChange={(event) => setPostKind(event.target.value)}
                      className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-navy outline-none focus:border-primary"
                    >
                      <option value="STORY">Câu chuyện Mỹ Lan</option>
                      <option value="CLUB">Nhịp đập câu lạc bộ</option>
                      <option value="RECAP">Khoảnh khắc &amp; Kỷ niệm</option>
                      <option value="APPRECIATION">Lời cảm ơn</option>
                      <option value="OTHER">Khác (tự nhập chủ đề)…</option>
                    </select>
                    {postKind === 'OTHER' && (
                      <input
                        id="community-post-custom-kind"
                        type="text"
                        value={customKind}
                        maxLength={50}
                        onChange={(event) => setCustomKind(event.target.value)}
                        placeholder="Nhập chủ đề (VD: Hỏi đáp, Chia sẻ mẹo hay, Review…)"
                        className="mt-2 h-10 w-full rounded-lg border border-primary/50 bg-background px-3 text-sm text-navy outline-none focus:border-primary"
                      />
                    )}
                  </div>
                  <div>
                    <label
                      htmlFor="community-post-club"
                      className="mb-1 block text-xs font-semibold text-text-muted"
                    >
                      Gắn với Câu lạc bộ (không bắt buộc)
                    </label>
                    <select
                      id="community-post-club"
                      value={selectedClubId}
                      onChange={(event) => setSelectedClubId(event.target.value)}
                      className="h-10 w-full rounded-lg border border-border bg-background px-3 text-sm text-navy outline-none focus:border-primary"
                    >
                      <option value="">— Không gắn CLB (Đăng chung) —</option>
                      {availableClubs.map((club) => (
                        <option key={club.id} value={club.id}>
                          {club.name}
                          {club.visibility === 'PRIVATE' ? ' (Riêng tư)' : ''}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>
                <input
                  id="community-post-title"
                  type="text"
                  value={title}
                  maxLength={160}
                  onChange={(event) => setTitle(event.target.value)}
                  placeholder="Tiêu đề bài viết (VD: AI có thể code thay bạn? Bạn đã thử chưa?)"
                  className="h-10 rounded-lg border border-border bg-background px-4 text-sm font-semibold text-navy outline-none focus:border-primary"
                />
                <textarea
                  id="community-post"
                  value={content}
                  onChange={(event) => setContent(event.target.value)}
                  rows={6}
                  maxLength={5000}
                  autoFocus
                  placeholder="Viết nội dung chia sẻ… (Hỗ trợ xuống dòng, **chữ in đậm**, - gạch đầu dòng, #hashtag và Ctrl+V dán ảnh)"
                  className="resize-y rounded-lg border border-border bg-background px-4 py-3 text-sm leading-relaxed outline-none focus:border-primary"
                />
                <div className="flex items-center justify-between text-[11px] text-text-muted">
                  <span>Mẹo: Dùng **chữ đậm**, dấu - để tạo danh sách, #hashtag và Ctrl+V để dán ảnh.</span>
                  <span>{content.length} / 5.000</span>
                </div>
                {mediaPreview && (
                  <div
                    onClick={() => {
                      if (mediaType !== 'VIDEO') {
                        setLightboxImage({ src: mediaPreview, title: 'Xem trước ảnh đính kèm' })
                      }
                    }}
                    className={cn(
                      'relative overflow-hidden rounded-lg border border-border bg-background',
                      mediaType !== 'VIDEO' && 'cursor-pointer group',
                    )}
                    title={mediaType !== 'VIDEO' ? 'Nhấn để xem ảnh phóng to' : undefined}
                  >
                    {mediaType === 'VIDEO' ? (
                      <video src={mediaPreview} controls className="max-h-80 w-full bg-black" />
                    ) : (
                      <img
                        src={mediaPreview}
                        alt="Xem trước nội dung đính kèm"
                        className="max-h-80 w-full bg-navy/[0.04] object-contain transition-transform duration-300 group-hover:scale-[1.01]"
                      />
                    )}
                    <button
                      type="button"
                      aria-label="Xóa ảnh/video đính kèm"
                      onClick={(e) => {
                        e.stopPropagation()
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
                      loading={
                        uploading || actions.createPost.isPending || actions.updatePost.isPending
                      }
                      disabled={!content.trim()}
                    >
                      {editingPost ? 'Lưu thay đổi' : 'Đăng bài'}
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
              canEdit={post.authorUserId === user.id}
              canDelete={canModerate || post.authorUserId === user.id}
              deletePending={actions.deletePost.isPending}
              likePending={actions.toggleLike.isPending}
              commentPending={actions.addComment.isPending}
              onEdit={startEditing}
              onToggleLike={(postId, reaction) =>
                actions.toggleLike.mutate({ postId, reaction })
              }
              onAddComment={(postId, comment) =>
                actions.addComment.mutate({ postId, authorName: user.fullName, content: comment })
              }
              onDelete={(postId) =>
                actions.deletePost.mutate(postId, {
                  onSuccess: () => {
                    if (editingPost?.id === postId) resetComposer()
                    toast('Đã xóa bài viết.', { variant: 'success' })
                  },
                  onError: (error) =>
                    toast(error instanceof Error ? error.message : 'Không thể xóa bài viết.', {
                      variant: 'error',
                    }),
                })
              }
            />
          ))}
        </div>

        <aside className="hidden flex-col gap-4 xl:sticky xl:top-20 xl:flex xl:max-h-[calc(100dvh-6rem)] xl:overflow-y-auto xl:pr-0.5">
          <GamificationLeaderboard compact />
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

      <ImageLightbox image={lightboxImage} onClose={() => setLightboxImage(null)} />
      <SendAppreciationDialog open={thanksOpen} onOpenChange={setThanksOpen} />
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
