import { useEffect, useState } from 'react'
import {
  ArrowLeft,
  ArrowRight,
  Award,
  Bookmark,
  Building2,
  Calendar,
  CheckCircle2,
  Eye,
  Gift,
  Heart,
  Mail,
  MapPin,
  Phone,
  SearchX,
  Share2,
  Tag,
  Trophy,
  Users,
  Zap,
} from 'lucide-react'
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom'

import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { ErrorState } from '@/components/ui/ErrorState'
import { ImageLightbox, type LightboxImage } from '@/components/ui/ImageLightbox'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/toast-context'
import { CapacityIndicator } from '@/features/events/components/CapacityIndicator'
import { CompactEventCard } from '@/features/events/components/CompactEventCard'
import { EventStatusBadge } from '@/features/events/components/EventStatusBadge'
import { shareEvent } from '@/features/events/event-actions'
import { EventRegistrationSheet } from '@/features/events/registration/EventRegistrationSheet'
import { useEventBookmarks } from '@/features/events/useEventBookmarks'
import { formatFullDate, formatShortDate, formatTimeRange } from '@/features/events/event-format'
import { useAllEvents, useEventDetail } from '@/features/events/event-query'
import {
  EVENT_CATEGORY_LABELS,
  EVENT_FORMAT_LABELS,
  getRemainingSpots,
} from '@/features/events/event-types'
import type { EventItem } from '@/features/events/event-types'
import { isApiMode } from '@/lib/api-client'
import { cn } from '@/lib/cn'

/** Vị trí CTA sticky mobile — bằng chiều cao EmployeeBottomNav (~47px) + safe-area. */
const MOBILE_CTA_BOTTOM = 'calc(env(safe-area-inset-bottom, 0px) + 47px)'

const PEER_NAMES = ['Minh Tuấn', 'Thu Hà', 'Lan Phương', 'Đức Huy']
const HIGHLIGHT_ICONS = [Users, Heart, Trophy]

interface DetailSectionProps {
  id: string
  title: string
  icon: React.ReactNode
  children: React.ReactNode
}

function DetailSection({ id, title, icon, children }: DetailSectionProps) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-heading`}
      className="scroll-mt-24 rounded-xl border border-border bg-surface p-5 shadow-card md:p-6"
    >
      <div className="flex items-center gap-2">
        <span aria-hidden="true" className="text-primary">
          {icon}
        </span>
        <h2
          id={`${id}-heading`}
          className="font-heading text-lg font-semibold text-navy md:text-xl"
        >
          {title}
        </h2>
      </div>
      <div className="mt-4 flex flex-col gap-4">{children}</div>
    </section>
  )
}

/**
 * CTA chính theo trạng thái — nhấn vào chỉ hiện toast scope M4,
 * KHÔNG tạo registration record nào.
 */
function RegistrationCta({
  event,
  onRegister,
  className,
}: {
  event: EventItem
  onRegister: () => void
  className?: string
}) {
  const linkClasses = cn(
    'inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-primary px-6 text-sm font-semibold text-white transition-colors hover:bg-primary-strong',
    'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
    className,
  )

  if (event.status === 'CANCELLED') {
    return (
      <Button variant="secondary" disabled className={className}>
        Sự kiện đã hủy
      </Button>
    )
  }
  if (event.status === 'COMPLETED') {
    return (
      <Button variant="secondary" disabled className={className}>
        Sự kiện đã kết thúc
      </Button>
    )
  }
  if (event.availability === 'REGISTRATION_CLOSED') {
    return (
      <Button variant="secondary" disabled className={className}>
        Đã đóng đăng ký
      </Button>
    )
  }
  if (event.registrationStatus === 'REGISTERED') {
    return (
      <Link to="/my-tickets" className={linkClasses}>
        Xem vé của tôi
        <ArrowRight aria-hidden="true" className="size-4" />
      </Link>
    )
  }
  if (event.registrationStatus === 'WAITLISTED') {
    return (
      <Button variant="secondary" disabled className={className}>
        Đang trong danh sách chờ
      </Button>
    )
  }
  // API mode chưa hỗ trợ danh sách chờ — không mở sheet khi sự kiện đã đầy.
  if (event.availability === 'FULL_WAITLIST' && isApiMode()) {
    return (
      <Button variant="secondary" disabled className={className}>
        Đã hết chỗ
      </Button>
    )
  }

  const label =
    event.availability === 'FULL_WAITLIST' ? 'Đăng ký danh sách chờ' : 'Đăng ký tham gia'

  return (
    <Button onClick={onRegister} className={cn('h-12', className)} iconRight={<ArrowRight />}>
      {label}
    </Button>
  )
}

/** Trang Chi tiết sự kiện (/events/:eventId) — responsive 1 component. */
export function EventDetailPage() {
  const { eventId } = useParams<{ eventId: string }>()
  const navigate = useNavigate()
  const location = useLocation()
  const detailQuery = useEventDetail(eventId)
  const allQuery = useAllEvents()
  const { toast } = useToast()
  const { isSaved, toggleSave: toggleBookmark } = useEventBookmarks()

  // Đọc theo event.id — fallback khi chưa load xong (nút Lưu chưa render lúc này).
  const saved = isSaved(detailQuery.data ?? { id: eventId ?? '', isSaved: false })

  const toggleSave = () => {
    const event = detailQuery.data
    if (!event) return
    const next = toggleBookmark(event)
    toast(next ? 'Đã lưu sự kiện vào danh sách yêu thích.' : 'Đã hủy lưu sự kiện.', {
      variant: next ? 'success' : 'info',
    })
  }

  // ===== Cuộn tới hash section sau khi detail query load xong =====
  // Browser tự scroll khi tải trang tĩnh, nhưng tại thời điểm mount
  // section chưa tồn tại (đang skeleton) → phải scroll lại ở đây.
  useEffect(() => {
    if (!detailQuery.isSuccess) return
    const hash = location.hash.replace(/^#/, '')
    if (!hash) return
    const target = document.getElementById(hash)
    if (!target) return // hash không tồn tại → bỏ qua, không throw
    const reduceMotion =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
    target.scrollIntoView({ behavior: reduceMotion ? 'auto' : 'smooth' })
    // eventId trong deps: khi điều hướng A#hash → B#hash (cùng hash, query đã cache),
    // location.hash không đổi nhưng effect vẫn phải chạy cho section của event mới.
  }, [detailQuery.isSuccess, location.hash, eventId])

  const handleShare = () => {
    void (async () => {
      const outcome = await shareEvent({
        title: detailQuery.data?.title ?? 'Sự kiện Mỹ Lan Connect',
        text: detailQuery.data?.shortDescription ?? '',
        url: window.location.href,
      })
      if (outcome === 'shared') {
        toast('Đã mở bảng chia sẻ.', { variant: 'success' })
      } else if (outcome === 'copied') {
        toast('Đã sao chép liên kết chia sẻ vào bộ nhớ tạm.', { variant: 'success' })
      } else if (outcome === 'failed') {
        toast('Không thể chia sẻ lúc này. Vui lòng thử lại.', { variant: 'error' })
      }
      // 'cancelled' — người dùng tự đóng, không toast
    })()
  }

  const [registrationOpen, setRegistrationOpen] = useState(false)
  const [lightboxImage, setLightboxImage] = useState<LightboxImage | null>(null)

  const handleRegister = () => {
    setRegistrationOpen(true)
  }

  // ===== Loading =====
  if (detailQuery.isPending) {
    return (
      <div role="status" className="flex flex-col gap-4 pb-8">
        <span className="sr-only">Đang tải chi tiết sự kiện…</span>
        <Skeleton variant="block" className="h-10 w-2/3" />
        <Skeleton variant="block" className="h-64 w-full md:h-96" />
        <Skeleton variant="text" lines={4} />
      </div>
    )
  }

  // ===== Error =====
  if (detailQuery.isError) {
    return (
      <div className="pb-8">
        <ErrorState
          title="Không thể tải sự kiện"
          description="Đã có lỗi khi tải chi tiết sự kiện. Vui lòng thử lại."
          onRetry={() => {
            void detailQuery.refetch()
          }}
        />
      </div>
    )
  }

  const event = detailQuery.data

  // ===== Không tồn tại =====
  if (!event) {
    return (
      <div className="flex flex-col items-center gap-4 py-16 text-center">
        <span aria-hidden="true" className="text-text-muted">
          <SearchX className="size-10" />
        </span>
        <h1 className="font-heading text-2xl font-semibold text-navy">Không tìm thấy sự kiện</h1>
        <p className="max-w-md text-sm text-text-muted">
          Sự kiện bạn tìm không tồn tại hoặc đã bị gỡ khỏi hệ thống. Đường dẫn có thể đã thay đổi.
        </p>
        <Link
          to="/events"
          className="inline-flex h-12 items-center rounded-lg bg-primary px-6 text-sm font-semibold text-white transition-colors hover:bg-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
        >
          Quay lại danh sách sự kiện
        </Link>
      </div>
    )
  }

  const relatedEvents = (allQuery.data ?? []).filter((item) =>
    event.relatedEventIds.includes(item.id),
  )
  const extraPeers = Math.max(event.registeredCount - PEER_NAMES.length, 0)
  const remainingSpots = getRemainingSpots(event)

  const metaItems = [
    {
      icon: Calendar,
      label: 'Thời gian',
      value: `${formatShortDate(event.startAt)} (${formatTimeRange(event.startAt, event.endAt)})`,
    },
    { icon: MapPin, label: 'Địa điểm', value: event.locationName },
    {
      icon: Users,
      label: 'Sức chứa',
      value: `${event.registeredCount}/${event.capacity} chỗ`,
    },
    { icon: Building2, label: 'Đơn vị chủ trì', value: event.hostDepartment },
  ]

  const navItems = [
    { id: 'sec-overview', label: 'Tổng quan & Ý nghĩa' },
    { id: 'sec-format', label: 'Nội dung & Thể thức' },
    { id: 'sec-agenda', label: 'Lịch trình' },
    { id: 'sec-rules', label: 'Điều kiện & Quyền lợi' },
    ...(event.prizes && event.prizes.length > 0
      ? [{ id: 'sec-prizes', label: 'Giải thưởng' }]
      : []),
    { id: 'sec-contact', label: 'Liên hệ & Địa điểm' },
  ]

  const saveButton = (
    <button
      type="button"
      aria-pressed={saved}
      onClick={toggleSave}
      className={cn(
        'inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-xs font-semibold text-text transition-colors',
        'hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        saved && 'border-primary/40 text-primary-strong',
      )}
    >
      <Bookmark aria-hidden="true" className={cn('size-4', saved && 'fill-current')} />
      Lưu sự kiện
    </button>
  )

  const shareButton = (
    <button
      type="button"
      onClick={handleShare}
      className={cn(
        'inline-flex h-10 items-center gap-1.5 rounded-full border border-border bg-surface px-3.5 text-xs font-semibold text-text transition-colors',
        'hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
      )}
    >
      <Share2 aria-hidden="true" className="size-4" />
      Chia sẻ
    </button>
  )

  return (
    <div className="flex flex-col gap-5 pb-24 lg:pb-4">
      {/* ===== Breadcrumb + hành động ===== */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Đường dẫn trang" className="min-w-0 text-sm text-text-muted">
          <ol className="flex items-center gap-2">
            <li>
              <Link
                to="/events"
                className="inline-flex items-center gap-1.5 transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <ArrowLeft aria-hidden="true" className="size-4" />
                Sự kiện
              </Link>
            </li>
            <li aria-hidden="true">/</li>
            <li className="hidden sm:block">
              <Link
                to={`/events?cat=${event.category}`}
                className="transition-colors hover:text-primary focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {EVENT_CATEGORY_LABELS[event.category]}
              </Link>
            </li>
            <li aria-hidden="true" className="hidden sm:block">
              /
            </li>
            <li className="min-w-0">
              <span className="line-clamp-1 max-w-[40vw] font-semibold text-text sm:max-w-md">
                {event.title}
              </span>
            </li>
          </ol>
        </nav>
        <div className="flex shrink-0 items-center gap-2">
          {event.imageUrl && (
            <Button
              size="sm"
              variant="secondary"
              onClick={() =>
                setLightboxImage({
                  src: event.imageUrl,
                  title: event.title,
                  subtitle: EVENT_CATEGORY_LABELS[event.category],
                })
              }
              title="Xem ảnh poster sự kiện phóng to"
            >
              <Eye className="size-4" /> Xem poster
            </Button>
          )}
          {saveButton}
          {shareButton}
        </div>
      </div>

      {/* ===== Hero ===== */}
      <div
        onClick={() => {
          if (event.imageUrl) {
            setLightboxImage({
              src: event.imageUrl,
              title: event.title,
              subtitle: EVENT_CATEGORY_LABELS[event.category],
            })
          }
        }}
        className={cn(
          'relative overflow-hidden rounded-xl shadow-card',
          event.imageUrl && 'group cursor-pointer',
        )}
        title={event.imageUrl ? 'Bấm để xem ảnh poster sự kiện phóng to' : undefined}
      >
        <img
          src={event.imageUrl || '/assets/brand/event-default.webp'}
          alt={`Ảnh bìa sự kiện ${event.title}`}
          width={1600}
          height={900}
          onError={(e) => {
            const t = e.currentTarget
            if (!t.src.endsWith('/assets/brand/event-default.webp')) {
              t.src = '/assets/brand/event-default.webp'
            }
          }}
          className="h-72 w-full object-cover transition-transform duration-300 group-hover:scale-[1.01] md:h-[440px] bg-muted/20"
        />
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-gradient-to-t from-navy/95 via-navy/60 to-navy/10"
        />
        <div className="absolute inset-0 flex flex-col justify-end gap-3 p-5 md:p-8">
          <div className="flex flex-wrap items-center gap-2">
            <span className="inline-flex items-center rounded-full bg-primary px-3 py-1 text-xs font-bold text-white">
              {EVENT_CATEGORY_LABELS[event.category]}
            </span>
            <EventStatusBadge status={event.availability} className="bg-surface shadow-sm" />
            {event.registrationStatus !== 'NOT_REGISTERED' && (
              <EventStatusBadge
                status={event.registrationStatus}
                className="bg-surface shadow-sm"
              />
            )}
            <span className="rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm">
              {EVENT_FORMAT_LABELS[event.format]}
            </span>
            <span className="inline-flex items-center gap-1 rounded-full bg-white/15 px-3 py-1 text-xs font-semibold text-white backdrop-blur-sm">
              <Award aria-hidden="true" className="size-3.5 text-gold" />
              {`+${event.engagementPoints} Điểm gắn kết`}
            </span>
          </div>

          <h1 className="max-w-4xl font-heading text-2xl font-bold leading-tight text-white md:text-4xl">
            {event.title}
          </h1>
          <p className="max-w-3xl text-sm leading-relaxed text-white/85 md:text-base">
            {event.shortDescription}
          </p>

          <div className="grid grid-cols-2 gap-3 md:grid-cols-4">
            {metaItems.map((item) => {
              const Icon = item.icon
              return (
                <div key={item.label} className="flex items-start gap-2.5">
                  <span className="flex size-9 shrink-0 items-center justify-center rounded-lg bg-white/15">
                    <Icon aria-hidden="true" className="size-5 text-white" />
                  </span>
                  <div className="flex min-w-0 flex-col">
                    <span className="text-[11px] text-white/70">{item.label}</span>
                    <span className="truncate text-sm font-semibold text-white">{item.value}</span>
                  </div>
                </div>
              )
            })}
          </div>

          <div className="flex flex-wrap items-center gap-3 pt-1">
            <div className="flex -space-x-2">
              {PEER_NAMES.map((name) => (
                <Avatar key={name} name={name} size="sm" className="ring-2 ring-navy/60" />
              ))}
              <span className="flex size-8 items-center justify-center rounded-full bg-navy text-[11px] font-bold text-white ring-2 ring-navy/60">
                {`+${extraPeers}`}
              </span>
            </div>
            <p className="text-xs text-white/85">
              {`${event.registeredCount} đồng nghiệp đã quan tâm`}
            </p>
          </div>
        </div>
      </div>

      {/* ===== Mục lục (anchor) ===== */}
      <nav
        aria-label="Mục lục sự kiện"
        className="flex gap-1 overflow-x-auto rounded-lg border border-border bg-surface p-1.5"
      >
        {navItems.map((item) => (
          <a
            key={item.id}
            href={`#${item.id}`}
            onClick={(event) => {
              // preventDefault để tránh double-scroll của browser;
              // navigate cập nhật location.hash → useEffect scroll chủ động
              // (hoạt động cả khi mount mới với skeleton đang hiển thị).
              event.preventDefault()
              void navigate({ hash: `#${item.id}` })
            }}
            className={cn(
              'min-h-10 shrink-0 rounded-md px-3.5 py-2 text-xs font-semibold text-text-muted transition-colors hover:bg-background hover:text-text',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary md:text-sm',
            )}
          >
            {item.label}
          </a>
        ))}
      </nav>

      {/* ===== Nội dung chính ===== */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="flex flex-col gap-6 lg:col-span-8">
          {/* Tổng quan & ý nghĩa */}
          <DetailSection
            id="sec-overview"
            title="Tổng quan & Ý nghĩa"
            icon={<Heart className="size-5" />}
          >
            <p className="text-sm leading-relaxed text-text-muted md:text-[15px]">
              {event.description}
            </p>
            <div className="grid grid-cols-1 gap-3 md:grid-cols-3">
              {event.highlights.map((highlight, index) => {
                const Icon = HIGHLIGHT_ICONS[index % HIGHLIGHT_ICONS.length] ?? Users
                return (
                  <div
                    key={highlight.title}
                    className="flex flex-col gap-1.5 rounded-lg bg-background p-4"
                  >
                    <span className="flex size-9 items-center justify-center rounded-lg bg-primary/10 text-primary">
                      <Icon aria-hidden="true" className="size-5" />
                    </span>
                    <span className="font-heading text-sm font-semibold text-navy">
                      {highlight.title}
                    </span>
                    <p className="text-xs leading-relaxed text-text-muted">
                      {highlight.description}
                    </p>
                  </div>
                )
              })}
            </div>
          </DetailSection>

          {/* Nội dung & thể thức */}
          <DetailSection
            id="sec-format"
            title="Nội dung & Thể thức"
            icon={<Tag className="size-5" />}
          >
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
              <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
                <span className="text-xs text-text-muted">Hình thức</span>
                <span className="text-sm font-semibold text-navy">
                  {EVENT_FORMAT_LABELS[event.format]}
                </span>
              </div>
              <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
                <span className="text-xs text-text-muted">Sức chứa</span>
                <span className="text-sm font-semibold text-navy">{`${event.capacity} người`}</span>
              </div>
              <div className="flex flex-col gap-1 rounded-lg bg-background p-4">
                <span className="text-xs text-text-muted">Hạn đăng ký</span>
                <span className="text-sm font-semibold text-navy">
                  {formatShortDate(event.registrationDeadline)}
                </span>
              </div>
            </div>
            <div className="rounded-lg border border-border bg-background p-4">
              <p className="text-sm font-semibold text-navy">Từ khóa sự kiện</p>
              <div className="mt-2 flex flex-wrap gap-2">
                {event.tags.map((tag) => (
                  <Badge key={tag} variant="neutral">
                    {tag}
                  </Badge>
                ))}
              </div>
            </div>
          </DetailSection>

          {/* Lịch trình */}
          <DetailSection id="sec-agenda" title="Lịch trình" icon={<Calendar className="size-5" />}>
            <p className="text-xs text-text-muted">
              {`${formatFullDate(event.startAt)} · ${formatTimeRange(event.startAt, event.endAt)}`}
            </p>
            <ol className="relative flex flex-col gap-4 border-l-2 border-border pl-5 md:pl-6">
              {event.agenda.map((item) => (
                <li key={item.id} className="relative">
                  <span
                    aria-hidden="true"
                    className="absolute -left-[27px] top-1.5 size-3 rounded-full border-2 border-surface bg-primary md:-left-[31px]"
                  />
                  <div className="flex flex-col gap-0.5">
                    <span className="text-xs font-bold text-primary">{item.time}</span>
                    <span className="text-sm font-semibold text-navy">{item.title}</span>
                    <span className="text-xs leading-relaxed text-text-muted">
                      {item.description}
                    </span>
                    {item.location && (
                      <span className="mt-1 inline-flex w-fit items-center gap-1 rounded-full bg-background px-2 py-0.5 text-[11px] text-text-muted">
                        <MapPin aria-hidden="true" className="size-3" />
                        {item.location}
                      </span>
                    )}
                  </div>
                </li>
              ))}
            </ol>
          </DetailSection>

          {/* Điều kiện & quyền lợi */}
          <DetailSection
            id="sec-rules"
            title="Điều kiện tham gia & Quyền lợi"
            icon={<CheckCircle2 className="size-5" />}
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="flex flex-col gap-2.5 rounded-lg bg-background p-4">
                <span className="flex items-center gap-2 text-sm font-bold text-navy">
                  <Users aria-hidden="true" className="size-4 text-primary" />
                  Điều kiện tham gia
                </span>
                <ul className="flex flex-col gap-2">
                  {event.participationRequirements.map((requirement) => (
                    <li
                      key={requirement}
                      className="flex items-start gap-2 text-xs leading-relaxed text-text-muted"
                    >
                      <CheckCircle2
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0 text-teal"
                      />
                      <span>{requirement}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div className="flex flex-col gap-2.5 rounded-lg bg-background p-4">
                <span className="flex items-center gap-2 text-sm font-bold text-navy">
                  <Gift aria-hidden="true" className="size-4 text-primary" />
                  Quyền lợi &amp; Đặc quyền
                </span>
                <ul className="flex flex-col gap-2">
                  {event.benefits.map((benefit) => (
                    <li
                      key={benefit}
                      className="flex items-start gap-2 text-xs leading-relaxed text-text-muted"
                    >
                      <CheckCircle2
                        aria-hidden="true"
                        className="mt-0.5 size-4 shrink-0 text-teal"
                      />
                      <span>{benefit}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>
          </DetailSection>

          {/* Giải thưởng (nếu có) */}
          {event.prizes && event.prizes.length > 0 && (
            <DetailSection
              id="sec-prizes"
              title="Cơ cấu giải thưởng & Vinh danh"
              icon={<Trophy className="size-5" />}
            >
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
                {event.prizes.map((prize) => (
                  <div
                    key={prize.rank}
                    className="flex flex-col items-center gap-1 rounded-lg bg-background p-4 text-center"
                  >
                    <Trophy aria-hidden="true" className="size-6 text-gold" />
                    <span className="text-[11px] font-bold uppercase tracking-wide text-primary">
                      {prize.rank}
                    </span>
                    <span className="font-heading text-sm font-bold text-navy">{prize.value}</span>
                    <span className="text-xs leading-relaxed text-text-muted">
                      {prize.description}
                    </span>
                  </div>
                ))}
              </div>
            </DetailSection>
          )}

          {/* Liên hệ & địa điểm */}
          <DetailSection
            id="sec-contact"
            title="Liên hệ ban tổ chức & Địa điểm"
            icon={<MapPin className="size-5" />}
          >
            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
              <div className="flex flex-col gap-3 rounded-lg bg-background p-4">
                <div className="flex items-center gap-3">
                  <Avatar name={event.contact.name} size="lg" />
                  <div className="flex min-w-0 flex-col">
                    <span className="text-[11px] font-bold uppercase tracking-wide text-primary">
                      Ban tổ chức
                    </span>
                    <span className="font-heading text-sm font-bold text-navy">
                      {event.contact.name}
                    </span>
                    <span className="text-xs text-text-muted">{event.contact.role}</span>
                  </div>
                </div>
                <div className="flex flex-wrap gap-2">
                  <a
                    href={`tel:${event.contact.phone}`}
                    className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-4 text-xs font-semibold text-text transition-colors hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                  >
                    <Phone aria-hidden="true" className="size-4 text-primary" />
                    {`Ext: ${event.contact.phone}`}
                  </a>
                  {event.contact.email && (
                    <a
                      href={`mailto:${event.contact.email}`}
                      className="inline-flex min-h-11 flex-1 items-center justify-center gap-1.5 rounded-lg border border-border bg-surface px-4 text-xs font-semibold text-text transition-colors hover:bg-background focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
                    >
                      <Mail aria-hidden="true" className="size-4 text-primary" />
                      Gửi email
                    </a>
                  )}
                </div>
              </div>

              <div className="flex flex-col gap-2 rounded-lg border border-dashed border-border bg-background p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold text-navy">Vị trí tổ chức</span>
                  <Badge variant="info">Bản đồ nội bộ (sắp có)</Badge>
                </div>
                <div className="flex h-28 items-center justify-center rounded-md bg-navy/5">
                  <MapPin aria-hidden="true" className="size-8 text-navy/50" />
                </div>
                <p className="text-xs font-medium leading-relaxed text-text">
                  {event.locationAddress}
                </p>
                <p className="text-[11px] text-text-muted">
                  Bản đồ chi tiết sẽ được tích hợp cùng dịch vụ định vị nội bộ ở phiên bản sau.
                </p>
              </div>
            </div>
          </DetailSection>

          {/* Sự kiện liên quan */}
          {relatedEvents.length > 0 && (
            <section aria-labelledby="related-heading" className="flex flex-col gap-3">
              <h2 id="related-heading" className="font-heading text-lg font-semibold text-navy">
                Hoạt động gắn kết đồng hành
              </h2>
              <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
                {relatedEvents.map((related) => (
                  <CompactEventCard key={related.id} event={related} />
                ))}
              </div>
            </section>
          )}
        </div>

        {/* ===== Cột đăng ký sticky (desktop) ===== */}
        <aside aria-label="Thông tin đăng ký" className="hidden lg:col-span-4 lg:block">
          <div className="sticky top-24 overflow-hidden rounded-xl border border-border bg-surface shadow-overlay">
            <div aria-hidden="true" className="h-1.5 bg-primary" />
            <div className="flex flex-col gap-4 p-5">
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-text-muted">
                  Phí tham gia
                </span>
                <span className="font-heading text-base font-bold text-teal">
                  Hoàn toàn miễn phí
                </span>
              </div>
              <p className="-mt-2 text-xs text-text-muted">
                Được tài trợ 100% bởi Quỹ Phúc lợi &amp; Công đoàn Tập đoàn Mỹ Lan.
              </p>

              <div className="flex flex-col gap-2.5 rounded-lg bg-background p-4">
                <div className="flex items-center justify-between text-sm">
                  <span className="font-semibold text-navy">Tiến độ ghi danh</span>
                  <span className="font-bold text-primary">{`${event.registeredCount}/${event.capacity}`}</span>
                </div>
                <CapacityIndicator event={event} />
                <div className="flex items-center justify-between gap-2 text-xs text-text-muted">
                  <span className="inline-flex items-center gap-1 font-semibold text-primary-strong">
                    <Zap aria-hidden="true" className="size-3.5" />
                    {`Còn ${remainingSpots} suất`}
                  </span>
                  <span>{`Hạn chót: ${formatShortDate(event.registrationDeadline)}`}</span>
                </div>
              </div>

              <RegistrationCta event={event} onRegister={handleRegister} className="w-full" />

              <div className="flex flex-col gap-2 border-t border-border pt-3">
                <span className="text-xs font-bold text-navy">Đặc quyền người tham gia:</span>
                {event.benefits.slice(0, 4).map((benefit) => (
                  <span
                    key={benefit}
                    className="flex items-start gap-2 text-xs leading-relaxed text-text-muted"
                  >
                    <CheckCircle2 aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-teal" />
                    <span>{benefit}</span>
                  </span>
                ))}
              </div>
            </div>
          </div>
        </aside>
      </div>

      {/* ===== CTA sticky mobile — nằm trên EmployeeBottomNav, có safe-area ===== */}
      <div
        className="fixed inset-x-0 z-30 border-t border-border bg-surface/95 backdrop-blur-lg lg:hidden"
        style={{ bottom: MOBILE_CTA_BOTTOM }}
      >
        <div className="flex h-16 items-center justify-between gap-3 px-4">
          <div className="flex min-w-0 flex-col">
            <span className="text-[11px] text-text-muted">Chi phí tham gia</span>
            <span className="text-sm font-bold text-teal">Miễn phí 100%</span>
            <span className="flex items-center gap-1 text-xs font-semibold text-primary-strong">
              <span aria-hidden="true" className="size-1.5 rounded-full bg-primary" />
              {event.availability === 'FULL_WAITLIST'
                ? `Danh sách chờ: ${event.waitlistCount} người`
                : event.availability === 'AVAILABLE' || event.availability === 'ALMOST_FULL'
                  ? `Còn ${remainingSpots} suất trống`
                  : EVENT_FORMAT_LABELS[event.format]}
            </span>
          </div>
          <RegistrationCta event={event} onRegister={handleRegister} className="shrink-0 px-5" />
        </div>
      </div>

      {/* ===== Sheet đăng ký — ResponsiveSheet (modal desktop / bottom sheet mobile) ===== */}
      {registrationOpen && (
        <EventRegistrationSheet event={event} open onOpenChange={setRegistrationOpen} />
      )}

      {/* ===== Lightbox xem poster sự kiện phóng to ===== */}
      <ImageLightbox image={lightboxImage} onClose={() => setLightboxImage(null)} />
    </div>
  )
}
