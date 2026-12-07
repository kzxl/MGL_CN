import { useEffect, useMemo, useRef, useState } from 'react'
import type { ReactNode } from 'react'
import {
  ArrowLeft,
  Award,
  Building2,
  CalendarDays,
  Camera,
  Eye,
  Heart,
  HeartPulse,
  ImagePlus,
  MapPin,
  QrCode,
  Search,
  Sparkles,
  Users,
  X,
  ZoomIn,
  Info,
  CheckCircle2,
} from 'lucide-react'
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom'

import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent } from '@/components/ui/Dialog'
import { ImageLightbox, type LightboxImage } from '@/components/ui/ImageLightbox'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/toast-context'
import { useAuth } from '@/features/auth/AuthContext'
import { useClubs } from '@/features/clubs/club-query'
import { computeEngagementPoints } from '@/features/engagement/engagement-points'
import { useAppreciations, useSendAppreciation } from '@/features/engagement/engagement-query'
import { useAllEvents } from '@/features/events/event-query'
import { formatShortDate } from '@/features/events/event-format'
import { useMyRegistrations } from '@/features/events/registration/registration-query'
import { isActiveStatus } from '@/features/events/registration/registration-types'
import { useMhcMe } from '@/features/mhc/mhc-query'
import { useColleagues, useColleagueProfile } from '@/features/profile/colleague-query'
import type { Colleague } from '@/features/profile/colleague-service'
import { prepareProfileImage } from '@/features/profile/profile-image'
import { uploadProfileImage, type ProfileImageKind } from '@/features/profile/profile-service'
import { isApiMode } from '@/lib/api-client'
import { cn } from '@/lib/cn'

export function ProfilePage() {
  const { employeeId } = useParams<{ employeeId?: string }>()
  const navigate = useNavigate()
  const { user, updateProfileMedia } = useAuth()
  const { toast } = useToast()

  const isOwnProfile =
    !employeeId ||
    employeeId.toUpperCase() === user?.employeeId?.toUpperCase() ||
    employeeId === user?.id

  // Dữ liệu khi xem hồ sơ đồng nghiệp khác
  const colleagueQuery = useColleagueProfile(!isOwnProfile ? employeeId : undefined)
  const colleagueData = colleagueQuery.data

  // Modal gửi lời cảm ơn
  const [dialogOpen, setDialogOpen] = useState(false)
  const [recipient, setRecipient] = useState<Colleague | null>(null)
  const [colleagueFilter, setColleagueFilter] = useState('')
  const [value, setValue] = useState('Tận tâm & Hợp tác')
  const [message, setMessage] = useState('')
  const [uploading, setUploading] = useState<ProfileImageKind | null>(null)
  const avatarInputRef = useRef<HTMLInputElement>(null)
  const coverInputRef = useRef<HTMLInputElement>(null)

  // Tra cứu đồng nghiệp nhanh tại trang Hồ sơ
  const [searchEmployeeQuery, setSearchEmployeeQuery] = useState('')
  const [searchDropdownOpen, setSearchDropdownOpen] = useState(false)
  const searchContainerRef = useRef<HTMLDivElement>(null)
  const searchedColleaguesQuery = useColleagues(searchEmployeeQuery)
  const searchedColleagues = searchedColleaguesQuery.data ?? []

  // Lightbox xem ảnh Avatar & Ảnh bìa
  const [lightboxImage, setLightboxImage] = useState<LightboxImage | null>(null)
  // Modal giải thích & lịch sử điểm gắn kết
  const [pointsModalOpen, setPointsModalOpen] = useState(false)
  const [searchParams] = useSearchParams()

  useEffect(() => {
    if (searchParams.get('points') === '1' || searchParams.get('tab') === 'points') {
      setPointsModalOpen(true)
    }
  }, [searchParams])

  useEffect(() => {
    function handleClickOutside(e: MouseEvent) {
      if (searchContainerRef.current && !searchContainerRef.current.contains(e.target as Node)) {
        setSearchDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  // Dữ liệu cho cá nhân
  const colleaguesQuery = useColleagues(colleagueFilter)
  const colleagues = colleaguesQuery.data ?? []
  const effectiveRecipient = recipient ?? colleagues[0] ?? null
  const recipientOptions =
    effectiveRecipient && !colleagues.some((item) => item.id === effectiveRecipient.id)
      ? [effectiveRecipient, ...colleagues]
      : colleagues

  const registrations = useMyRegistrations(isOwnProfile ? user?.employeeId : undefined)
  const clubs = useClubs({ q: '', category: '', joinedOnly: true })
  const appreciations = useAppreciations(isOwnProfile ? user?.employeeId ?? '' : '')
  const eventsQuery = useAllEvents()
  const sendAppreciation = useSendAppreciation()
  const mhc = useMhcMe()

  // Thông tin user hiển thị
  const displayedUser = isOwnProfile ? user : colleagueData?.user
  const displayedClubs = isOwnProfile
    ? clubs.data ?? []
    : (colleagueData?.clubs ?? [])
  const displayedAppreciations = isOwnProfile
    ? appreciations.data ?? []
    : (colleagueData?.appreciations ?? [])

  const activeRegistrations =
    registrations.data?.filter((item) => item.status !== 'CANCELLED').length ?? 0
  const ownPoints = computeEngagementPoints({
    activeEvents: activeRegistrations,
    joinedClubs: clubs.data?.length ?? 0,
    appreciations: appreciations.data?.length ?? 0,
  })

  const displayedStats = isOwnProfile
    ? {
        activeEvents: activeRegistrations,
        joinedClubs: clubs.data?.length ?? 0,
        appreciations: appreciations.data?.length ?? 0,
        points: ownPoints,
      }
    : (colleagueData?.stats ?? {
        activeEvents: 0,
        joinedClubs: displayedClubs.length,
        appreciations: displayedAppreciations.length,
        points: 0,
      })

  const milestones = useMemo(() => {
    if (isOwnProfile) {
      const eventTitles = new Map((eventsQuery.data ?? []).map((event) => [event.id, event.title]))
      return [
        ...(registrations.data ?? [])
          .filter((item) => isActiveStatus(item.status))
          .map((item) => ({
            date: item.registeredAt,
            title: `Đăng ký ${eventTitles.get(item.eventId) ?? 'sự kiện nội bộ'}`,
          })),
        ...(appreciations.data ?? []).map((item) => ({
          date: item.createdAt,
          title: `Nhận lời cảm ơn từ ${item.fromName}`,
        })),
      ]
        .sort((left, right) => right.date.localeCompare(left.date))
        .slice(0, 6)
    }

    // Milestones của đồng nghiệp
    return (displayedAppreciations ?? [])
      .map((item) => ({
        date: item.createdAt,
        title: `Nhận lời cảm ơn từ ${item.fromName}`,
      }))
      .sort((left, right) => right.date.localeCompare(left.date))
      .slice(0, 6)
  }, [
    isOwnProfile,
    eventsQuery.data,
    registrations.data,
    appreciations.data,
    displayedAppreciations,
  ])

  if (!user) return null

  // Đang tải hồ sơ đồng nghiệp
  if (!isOwnProfile && colleagueQuery.isLoading) {
    return (
      <div className="flex flex-col gap-6">
        <Skeleton className="h-44 w-full rounded-xl" />
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
          <Skeleton className="h-64 rounded-xl" />
          <Skeleton className="h-64 rounded-xl" />
        </div>
      </div>
    )
  }

  // Lỗi không tìm thấy đồng nghiệp
  if (!isOwnProfile && (colleagueQuery.isError || !colleagueData)) {
    return (
      <div className="flex flex-col gap-6">
        <div className="flex flex-col items-center justify-center rounded-xl border border-border bg-surface p-12 text-center shadow-card">
          <div className="mb-4 flex size-16 items-center justify-center rounded-full bg-navy/10 text-navy">
            <Users className="size-8" />
          </div>
          <h2 className="font-heading text-2xl font-bold text-navy">
            Không tìm thấy thông tin nhân viên
          </h2>
          <p className="mt-2 max-w-md text-sm text-text-muted">
            Không tìm thấy đồng nghiệp với mã định danh "{employeeId}". Vui lòng kiểm tra lại mã nhân
            viên hoặc sử dụng thanh tra cứu để tìm đồng nghiệp khác.
          </p>
          <div className="mt-6 flex flex-wrap gap-3">
            <Button variant="primary" onClick={() => navigate('/profile')}>
              <ArrowLeft className="size-4" /> Về hồ sơ của tôi
            </Button>
            <Button variant="secondary" onClick={() => navigate('/search')}>
              <Search className="size-4" /> Tìm kiếm toàn cục
            </Button>
          </div>
        </div>
      </div>
    )
  }

  if (!displayedUser) return null

  async function handleImageSelected(kind: ProfileImageKind, file: File | undefined) {
    if (!file) return
    setUploading(kind)
    try {
      const prepared = await prepareProfileImage(file, kind)
      const url = await uploadProfileImage(kind, prepared)
      updateProfileMedia(kind === 'avatar' ? { avatarUrl: url } : { coverUrl: url })
      toast(kind === 'avatar' ? 'Đã cập nhật ảnh đại diện.' : 'Đã cập nhật ảnh bìa.', {
        variant: 'success',
      })
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Không thể cập nhật ảnh.', {
        variant: 'error',
      })
    } finally {
      setUploading(null)
    }
  }

  const handleOpenThanksDialog = () => {
    if (!isOwnProfile && displayedUser) {
      setRecipient({
        id: displayedUser.employeeId,
        name: displayedUser.fullName,
        department: displayedUser.department,
        jobTitle: displayedUser.jobTitle,
        avatarUrl: displayedUser.avatarUrl,
      })
    }
    setDialogOpen(true)
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Thanh tra cứu hồ sơ nhân viên */}
      <div ref={searchContainerRef} className="relative z-20">
        <div className="flex items-center gap-2 rounded-xl border border-border bg-surface px-4 py-2.5 shadow-card transition-colors focus-within:border-primary/60">
          <Search className="size-4 shrink-0 text-text-muted" />
          <input
            type="search"
            value={searchEmployeeQuery}
            onChange={(e) => {
              setSearchEmployeeQuery(e.target.value)
              setSearchDropdownOpen(true)
            }}
            onFocus={() => setSearchDropdownOpen(true)}
            placeholder="Tra cứu hồ sơ nhân viên khác (nhập tên, mã NV, phòng ban hoặc chức vụ)..."
            className="w-full bg-transparent text-sm text-navy outline-none placeholder:text-text-muted"
            autoComplete="off"
          />
          {searchEmployeeQuery && (
            <button
              type="button"
              onClick={() => {
                setSearchEmployeeQuery('')
                setSearchDropdownOpen(false)
              }}
              className="p-1 text-text-muted hover:text-navy"
              title="Xóa tìm kiếm"
            >
              <X className="size-4" />
            </button>
          )}
        </div>

        {/* Dropdown danh sách nhân viên tra cứu */}
        {searchDropdownOpen && searchEmployeeQuery.trim().length > 0 && (
          <div className="absolute left-0 right-0 top-full mt-2 max-h-80 overflow-y-auto rounded-xl border border-border bg-surface p-2 shadow-overlay">
            {searchedColleagues.length === 0 ? (
              <p className="p-4 text-center text-sm text-text-muted">
                Không tìm thấy nhân viên nào phù hợp với "{searchEmployeeQuery}".
              </p>
            ) : (
              <div className="space-y-1">
                {searchedColleagues.map((colleague) => (
                  <button
                    key={colleague.id}
                    type="button"
                    onClick={() => {
                      setSearchDropdownOpen(false)
                      setSearchEmployeeQuery('')
                      navigate(`/profile/${colleague.id}`)
                    }}
                    className="flex w-full items-center gap-3 rounded-lg p-2.5 text-left transition-colors hover:bg-background"
                  >
                    <Avatar name={colleague.name} src={colleague.avatarUrl} size="md" />
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-2">
                        <span className="font-bold text-navy truncate">{colleague.name}</span>
                        <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary-strong">
                          {colleague.id}
                        </span>
                      </div>
                      <p className="text-xs text-text-muted truncate">
                        {colleague.jobTitle} · {colleague.department}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>
        )}
      </div>

      {/* Banner thông báo khi đang xem hồ sơ đồng nghiệp */}
      {!isOwnProfile && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-primary/25 bg-primary/5 px-4 py-3 text-sm text-navy shadow-sm">
          <div className="flex items-center gap-2">
            <Users className="size-4 text-primary" />
            <span>
              Bạn đang xem hồ sơ của đồng nghiệp:{' '}
              <strong className="font-bold text-navy">{displayedUser.fullName}</strong> (
              {displayedUser.employeeId})
            </span>
          </div>
          <Link
            to="/profile"
            className="inline-flex items-center gap-1.5 font-bold text-primary hover:text-primary-strong hover:underline"
          >
            <ArrowLeft className="size-4" /> Về trang cá nhân của tôi
          </Link>
        </div>
      )}

      {/* Profile Card Header (Ảnh bìa & Avatar) */}
      <section className="overflow-hidden rounded-xl border border-border bg-surface shadow-card">
        {/* Khung ảnh bìa */}
        <div
          onClick={() => {
            if (displayedUser.coverUrl) {
              setLightboxImage({
                src: displayedUser.coverUrl,
                title: `Ảnh bìa - ${displayedUser.fullName}`,
                subtitle: `${displayedUser.employeeId} · ${displayedUser.site}`,
              })
            }
          }}
          className={cn(
            'relative h-36 sm:h-44 group',
            displayedUser.coverUrl && 'cursor-pointer',
          )}
          title={displayedUser.coverUrl ? 'Bấm để xem ảnh bìa' : undefined}
        >
          {displayedUser.coverUrl ? (
            <>
              <img
                src={displayedUser.coverUrl}
                alt={`Ảnh bìa của ${displayedUser.fullName}`}
                className="absolute inset-0 size-full object-cover transition-transform duration-300 group-hover:scale-[1.01]"
              />
              <div className="absolute inset-0 bg-navy/20 opacity-0 transition-opacity group-hover:opacity-100 flex items-center justify-center">
                <span className="inline-flex items-center gap-1.5 rounded-full bg-navy/75 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-sm shadow-md">
                  <ZoomIn className="size-3.5" /> Bấm để phóng to ảnh bìa
                </span>
              </div>
            </>
          ) : (
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-gradient-to-r from-[#48698d] via-navy to-teal"
            />
          )}

          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(circle_at_70%_20%,rgba(255,255,255,0.2),transparent_35%)]"
          />

          <span className="absolute left-4 top-4 rounded-full bg-navy/60 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-sm">
            <MapPin aria-hidden="true" className="mr-1 inline size-3.5" />{' '}
            {displayedUser.site || 'Khuôn viên xanh Long Đức'}
          </span>

          {/* Các nút thao tác trên ảnh bìa */}
          <div className="absolute bottom-3 right-3 flex items-center gap-2">
            {displayedUser.coverUrl && (
              <Button
                size="sm"
                variant="secondary"
                onClick={(e) => {
                  e.stopPropagation()
                  setLightboxImage({
                    src: displayedUser.coverUrl!,
                    title: `Ảnh bìa - ${displayedUser.fullName}`,
                    subtitle: `${displayedUser.employeeId} · ${displayedUser.site}`,
                  })
                }}
                className="border-white/60 bg-navy/55 text-white hover:bg-navy/80 hover:text-white backdrop-blur-sm"
              >
                <Eye aria-hidden="true" className="size-4" />
                Xem ảnh bìa
              </Button>
            )}

            {isOwnProfile && isApiMode() && (
              <Button
                size="sm"
                variant="secondary"
                loading={uploading === 'cover'}
                onClick={(e) => {
                  e.stopPropagation()
                  coverInputRef.current?.click()
                }}
                className="border-white/60 bg-navy/55 text-white hover:bg-navy/80 hover:text-white backdrop-blur-sm"
              >
                <ImagePlus aria-hidden="true" className="size-4" />
                {user.coverUrl ? 'Đổi ảnh bìa' : 'Thêm ảnh bìa'}
              </Button>
            )}
          </div>

          {isOwnProfile && (
            <input
              ref={coverInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="sr-only"
              aria-label="Chọn ảnh bìa"
              onChange={(event) => {
                const file = event.target.files?.[0]
                event.target.value = ''
                void handleImageSelected('cover', file)
              }}
            />
          )}
        </div>

        {/* Khung thông tin cá nhân & Avatar */}
        <div className="relative px-5 pb-6 sm:px-7">
          <div className="relative -mt-10 inline-block sm:-mt-12">
            <div
              onClick={() => {
                if (displayedUser.avatarUrl) {
                  setLightboxImage({
                    src: displayedUser.avatarUrl,
                    title: `Ảnh đại diện - ${displayedUser.fullName}`,
                    subtitle: `${displayedUser.employeeId} · ${displayedUser.department}`,
                  })
                }
              }}
              className={cn(
                'relative block rounded-full focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
                displayedUser.avatarUrl && 'cursor-pointer group',
              )}
              title={displayedUser.avatarUrl ? 'Bấm để xem ảnh đại diện' : undefined}
            >
              <Avatar
                name={displayedUser.fullName}
                src={displayedUser.avatarUrl}
                size="xl"
                className="ring-4 ring-surface transition-transform duration-200 group-hover:scale-105"
              />
              {displayedUser.avatarUrl && (
                <span className="absolute inset-0 flex items-center justify-center rounded-full bg-navy/40 opacity-0 transition-opacity group-hover:opacity-100">
                  <ZoomIn className="size-5 text-white" />
                </span>
              )}
            </div>

            {/* Nút đổi ảnh đại diện (chỉ khi xem hồ sơ của chính mình) */}
            {isOwnProfile && isApiMode() && (
              <>
                <button
                  type="button"
                  aria-label={user.avatarUrl ? 'Đổi ảnh đại diện' : 'Thêm ảnh đại diện'}
                  title="Ảnh JPG, PNG hoặc WebP"
                  onClick={(e) => {
                    e.stopPropagation()
                    avatarInputRef.current?.click()
                  }}
                  disabled={uploading === 'avatar'}
                  className="absolute -bottom-1 -right-1 inline-flex size-8 items-center justify-center rounded-full bg-primary text-white shadow-card transition hover:bg-primary-strong disabled:cursor-wait disabled:opacity-70"
                >
                  {uploading === 'avatar' ? (
                    <span
                      aria-hidden="true"
                      className="size-4 animate-spin rounded-full border-2 border-white/40 border-t-white"
                    />
                  ) : (
                    <Camera aria-hidden="true" className="size-4" />
                  )}
                </button>
                <input
                  ref={avatarInputRef}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  className="sr-only"
                  aria-label="Chọn ảnh đại diện"
                  onChange={(event) => {
                    const file = event.target.files?.[0]
                    event.target.value = ''
                    void handleImageSelected('avatar', file)
                  }}
                />
              </>
            )}
          </div>

          <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-heading text-3xl font-bold text-navy">
                  {displayedUser.fullName}
                </h1>
                <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary-strong">
                  {displayedUser.employeeId}
                </span>
                {isOwnProfile && mhc.data?.isMember && (
                  <span className="inline-flex items-center gap-1 rounded-full bg-teal/10 px-2.5 py-1 text-xs font-bold text-teal">
                    <HeartPulse aria-hidden="true" className="size-3.5" /> Hội MHC
                  </span>
                )}
              </div>
              <p className="mt-1 text-base font-semibold text-primary-strong">
                {displayedUser.jobTitle}
              </p>
              <p className="mt-2 flex items-center gap-1.5 text-sm text-text-muted">
                <Building2 aria-hidden="true" className="size-4" /> {displayedUser.department}
              </p>
            </div>
            <Button onClick={handleOpenThanksDialog}>
              <Heart aria-hidden="true" className="size-4" /> Gửi lời cảm ơn
            </Button>
          </div>

          <blockquote className="mt-5 rounded-lg bg-background p-4 text-sm italic leading-relaxed text-text-muted">
            “Nơi mỗi dòng thiết kế đều ươm mầm cho lòng trắc ẩn và tình thân phụng sự.”
          </blockquote>

          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat
              value={displayedStats.activeEvents}
              label="Sự kiện & hoạt động"
              icon={<CalendarDays className="size-5" />}
            />
            <Stat
              value={displayedStats.joinedClubs}
              label="Câu lạc bộ kết nối"
              icon={<Users className="size-5" />}
            />
            <Stat
              value={displayedStats.appreciations}
              label="Lời cảm ơn"
              icon={<Heart className="size-5" />}
            />
            <Stat
              value={displayedStats.points}
              label="Điểm gắn kết"
              icon={<Award className="size-5" />}
              onClick={() => setPointsModalOpen(true)}
              title="Bấm để xem chi tiết lịch sử tích điểm và quy tắc tính"
            />
          </div>
        </div>
      </section>

      {/* Main Content Sections */}
      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-6">
          <section className="rounded-xl border border-border bg-surface p-5 shadow-card sm:p-6">
            <h2 className="font-heading text-xl font-bold text-navy">
              Dấu mốc & Hành trình Mỹ Lan
            </h2>
            {milestones.length === 0 ? (
              <p className="mt-5 rounded-lg bg-background p-4 text-sm text-text-muted">
                Chưa có dấu mốc nào. Hoạt động sự kiện và lời cảm ơn sẽ được ghi nhận tại đây.
              </p>
            ) : (
              <div className="mt-5 space-y-4 border-l-2 border-border pl-5">
                {milestones.map((milestone, index) => (
                  <div
                    key={`${milestone.date}-${milestone.title}-${index}`}
                    className="relative rounded-lg bg-background p-4 before:absolute before:-left-[27px] before:top-5 before:size-3 before:rounded-full before:border-2 before:border-surface before:bg-primary"
                  >
                    <p className="text-xs font-bold text-primary-strong">
                      {formatShortDate(milestone.date)}
                    </p>
                    <p className="mt-1 text-sm font-bold text-navy">{milestone.title}</p>
                  </div>
                ))}
              </div>
            )}
          </section>

          <section
            id="appreciations"
            className="rounded-xl border border-border bg-surface p-5 shadow-card sm:p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-heading text-xl font-bold text-navy">
                  Bức tường Tri ân & Lời cảm ơn
                </h2>
                <p className="mt-1 text-sm text-text-muted">
                  {isOwnProfile
                    ? 'Những lời cảm ơn từ đồng nghiệp trong hành trình Mỹ Lan.'
                    : `Những lời cảm ơn đồng nghiệp đã gửi tặng ${displayedUser.fullName}.`}
                </p>
              </div>
              <Button size="sm" onClick={handleOpenThanksDialog}>
                Gửi lời cảm ơn
              </Button>
            </div>
            {isOwnProfile && appreciations.isLoading && (
              <Skeleton className="mt-5 h-40 rounded-lg" />
            )}
            {displayedAppreciations.length === 0 && (
              <p className="mt-5 rounded-lg bg-background p-4 text-sm text-text-muted">
                Chưa có lời cảm ơn nào. Những lời nhắn từ đồng nghiệp sẽ xuất hiện tại đây.
              </p>
            )}
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {displayedAppreciations.map((item) => (
                <article
                  key={item.id}
                  className="rounded-lg border border-primary/15 bg-primary/5 p-4"
                >
                  <Heart aria-hidden="true" className="size-5 fill-primary/15 text-primary" />
                  <p className="mt-3 text-sm italic leading-relaxed text-text-muted">
                    “{item.message}”
                  </p>
                  <div className="mt-4 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-navy">{item.fromName}</span>
                    <span className="rounded-full bg-surface px-2 py-1 text-[10px] font-bold text-primary-strong">
                      {item.value}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>

        <aside className="flex flex-col gap-4">
          <section className="rounded-xl border border-border bg-surface p-5 shadow-card">
            <h2 className="font-heading text-lg font-bold text-navy">Câu lạc bộ trực thuộc</h2>
            {displayedClubs.length === 0 && (
              <p className="mt-3 text-sm text-text-muted">
                {isOwnProfile ? 'Bạn chưa tham gia câu lạc bộ nào.' : 'Chưa tham gia câu lạc bộ nào.'}
              </p>
            )}
            <div className="mt-4 space-y-3">
              {displayedClubs.map((club) => (
                <Link
                  key={club.id}
                  to={`/clubs/${club.id}`}
                  className="block rounded-lg bg-background p-3 text-sm font-bold text-navy hover:text-primary-strong"
                >
                  {club.name}
                </Link>
              ))}
            </div>
            {isOwnProfile && (
              <Link to="/clubs" className="mt-4 inline-flex text-sm font-bold text-primary-strong">
                Khám phá thêm CLB
              </Link>
            )}
          </section>

          {isOwnProfile && mhc.data?.isMember && (
            <section className="rounded-xl border border-border bg-surface p-5 shadow-card">
              <div className="flex items-center gap-2">
                <HeartPulse aria-hidden="true" className="size-5 text-primary" />
                <h2 className="font-heading text-lg font-bold text-navy">Hội MHC</h2>
              </div>
              <p className="mt-2 text-sm text-text-muted">
                {mhc.data.assignment
                  ? `CLB rèn luyện: ${mhc.data.assignment.clubName}`
                  : 'Bạn chưa chọn CLB rèn luyện.'}
              </p>
              <p className="mt-1 text-xs text-teal">
                {mhc.data.attendanceSummary.rate}% điểm danh · {mhc.data.attendanceSummary.present}{' '}
                buổi đã tham gia
              </p>
              <Link
                to={mhc.data.requiredSelection ? '/mhc/select-club' : '/mhc'}
                className="mt-3 inline-flex text-sm font-bold text-primary-strong"
              >
                {mhc.data.requiredSelection ? 'Chọn CLB ngay' : 'Xem lịch rèn luyện'}
              </Link>
            </section>
          )}

          <section className="rounded-xl bg-navy p-5 text-white shadow-card">
            <QrCode aria-hidden="true" className="size-8 text-gold" />
            <p className="mt-3 text-xs uppercase tracking-wide text-white/70">
              Danh thiếp số Mỹ Lan
            </p>
            <p className="mt-1 font-heading text-xl font-bold">{displayedUser.fullName}</p>
            <p className="text-sm text-white/75">
              {displayedUser.employeeId} · {displayedUser.site || 'Mỹ Lan Group'}
            </p>
          </section>
        </aside>
      </div>

      {/* Modal Lightbox xem ảnh Avatar & Cover phóng to */}
      <ImageLightbox image={lightboxImage} onClose={() => setLightboxImage(null)} />

      {/* Modal gửi lời cảm ơn */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent
          title="Gửi lời cảm ơn"
          description="Ghi nhận một đồng nghiệp bằng lời nhắn chân thành và giá trị văn hóa phù hợp."
        >
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              if (!effectiveRecipient || !message.trim()) return
              sendAppreciation.mutate(
                {
                  fromName: user.fullName,
                  toEmployeeId: effectiveRecipient.id,
                  toName: effectiveRecipient.name,
                  message: message.trim(),
                  value,
                },
                {
                  onSuccess: () => {
                    setMessage('')
                    setColleagueFilter('')
                    setDialogOpen(false)
                    toast(`Đã gửi lời cảm ơn đến ${effectiveRecipient.name}.`, {
                      variant: 'success',
                    })
                  },
                },
              )
            }}
          >
            <label className="block text-sm font-bold text-navy" htmlFor="thanks-colleague-search">
              Tìm đồng nghiệp
            </label>
            <input
              id="thanks-colleague-search"
              type="search"
              value={colleagueFilter}
              onChange={(event) => setColleagueFilter(event.target.value)}
              className="field-control"
              placeholder="Nhập tên, mã nhân viên hoặc phòng ban…"
              autoComplete="off"
            />
            <label className="block text-sm font-bold text-navy" htmlFor="thanks-recipient">
              Người nhận
            </label>
            <select
              id="thanks-recipient"
              value={effectiveRecipient?.id ?? ''}
              onChange={(event) => {
                const next = recipientOptions.find((item) => item.id === event.target.value)
                setRecipient(next ?? null)
              }}
              className="field-control"
            >
              {recipientOptions.length === 0 && <option value="">Đang tải danh bạ…</option>}
              {recipientOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · {item.id}
                  {item.department ? ` · ${item.department}` : ''}
                </option>
              ))}
            </select>
            <label className="block text-sm font-bold text-navy" htmlFor="thanks-value">
              Giá trị ghi nhận
            </label>
            <select
              id="thanks-value"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              className="field-control"
            >
              <option>Tận tâm & Hợp tác</option>
              <option>Sáng tạo bứt phá</option>
              <option>Truyền cảm hứng</option>
              <option>Phụng sự cộng đồng</option>
            </select>
            <label className="block text-sm font-bold text-navy" htmlFor="thanks-message">
              Lời nhắn
            </label>
            <textarea
              id="thanks-message"
              required
              rows={5}
              maxLength={500}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              className="field-control resize-none"
              placeholder="Chia sẻ điều bạn trân trọng ở đồng nghiệp…"
            />
            <Button
              type="submit"
              fullWidth
              loading={sendAppreciation.isPending}
              disabled={!message.trim() || !effectiveRecipient}
            >
              <Sparkles aria-hidden="true" className="size-4" /> Gửi lời cảm ơn
            </Button>
          </form>
        </DialogContent>
      </Dialog>

      {/* Modal Chi tiết & Quy tắc Điểm gắn kết */}
      <Dialog open={pointsModalOpen} onOpenChange={setPointsModalOpen}>
        <DialogContent
          title="Điểm gắn kết Mỹ Lan Connect"
          description="Quy tắc tính điểm minh bạch và lịch sử tích lũy từ các hoạt động thực tế."
          className="max-w-xl max-h-[85vh] overflow-y-auto"
        >
          <div className="space-y-4 pt-2">
            <div className="flex items-center justify-between rounded-xl bg-primary/10 p-4 border border-primary/20">
              <div>
                <span className="text-xs font-semibold text-primary uppercase tracking-wide">Tổng điểm tích lũy</span>
                <div className="mt-1 flex items-baseline gap-2">
                  <span className="text-3xl font-extrabold text-navy">{displayedStats.points}</span>
                  <span className="text-sm font-bold text-text-muted">Điểm gắn kết</span>
                </div>
              </div>
              <div className="text-right">
                <Badge variant="primary">Cấp độ {Math.floor(displayedStats.points / 100) + 1}</Badge>
                <p className="mt-1 text-xs text-text-muted">
                  Còn {100 - (displayedStats.points % 100)} điểm để lên cấp tiếp theo
                </p>
              </div>
            </div>

            {/* Bảng quy tắc tính điểm minh bạch */}
            <div className="space-y-2">
              <h3 className="font-bold text-navy text-xs uppercase tracking-wide flex items-center gap-1.5">
                <Info className="size-3.5 text-primary" /> Quy tắc cộng điểm gắn kết
              </h3>
              <div className="grid grid-cols-3 gap-2 text-xs">
                <div className="rounded-lg border border-border bg-surface p-3 text-center space-y-1">
                  <span className="font-bold text-teal text-base">+20 đ</span>
                  <p className="text-text font-medium">Tham gia sự kiện</p>
                  <p className="text-[11px] text-text-muted">Check-in thành công</p>
                </div>
                <div className="rounded-lg border border-border bg-surface p-3 text-center space-y-1">
                  <span className="font-bold text-primary text-base">+10 đ</span>
                  <p className="text-text font-medium">Gia nhập CLB</p>
                  <p className="text-[11px] text-text-muted">Thành viên chính thức</p>
                </div>
                <div className="rounded-lg border border-border bg-surface p-3 text-center space-y-1">
                  <span className="font-bold text-amber-600 text-base">+5 đ</span>
                  <p className="text-text font-medium">Nhận cảm ơn</p>
                  <p className="text-[11px] text-text-muted">Từ đồng nghiệp</p>
                </div>
              </div>
            </div>

            {/* Lịch sử hoạt động đóng góp điểm */}
            <div className="space-y-2">
              <h3 className="font-bold text-navy text-xs uppercase tracking-wide">
                Chi tiết nguồn điểm ({displayedUser.fullName}):
              </h3>
              <div className="space-y-2 max-h-52 overflow-y-auto pr-1 text-xs">
                {displayedStats.activeEvents > 0 && (
                  <div className="flex items-center justify-between rounded-lg border border-border/70 bg-surface p-2.5">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="size-4 text-teal shrink-0" />
                      <div>
                        <p className="font-semibold text-navy">Tham gia &amp; Check-in sự kiện ({displayedStats.activeEvents} sự kiện)</p>
                        <p className="text-[11px] text-text-muted">{displayedStats.activeEvents} × 20 điểm/sự kiện</p>
                      </div>
                    </div>
                    <span className="font-bold text-teal">+{displayedStats.activeEvents * 20} đ</span>
                  </div>
                )}

                {displayedStats.joinedClubs > 0 && (
                  <div className="flex items-center justify-between rounded-lg border border-border/70 bg-surface p-2.5">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="size-4 text-primary shrink-0" />
                      <div>
                        <p className="font-semibold text-navy">Sinh hoạt Câu lạc bộ ({displayedStats.joinedClubs} CLB)</p>
                        <p className="text-[11px] text-text-muted">{displayedStats.joinedClubs} × 10 điểm/CLB</p>
                      </div>
                    </div>
                    <span className="font-bold text-primary">+{displayedStats.joinedClubs * 10} đ</span>
                  </div>
                )}

                {displayedStats.appreciations > 0 && (
                  <div className="flex items-center justify-between rounded-lg border border-border/70 bg-surface p-2.5">
                    <div className="flex items-center gap-2">
                      <CheckCircle2 className="size-4 text-amber-500 shrink-0" />
                      <div>
                        <p className="font-semibold text-navy">Lời cảm ơn từ đồng nghiệp ({displayedStats.appreciations} lời cảm ơn)</p>
                        <p className="text-[11px] text-text-muted">{displayedStats.appreciations} × 5 điểm/lời cảm ơn</p>
                      </div>
                    </div>
                    <span className="font-bold text-amber-600">+{displayedStats.appreciations * 5} đ</span>
                  </div>
                )}

                {displayedStats.points === 0 && (
                  <p className="py-4 text-center text-text-muted">
                    Chưa có điểm gắn kết. Tham gia sự kiện hoặc câu lạc bộ để bắt đầu tích lũy!
                  </p>
                )}
              </div>
            </div>

            <div className="flex justify-end pt-2 border-t border-border">
              <Button onClick={() => setPointsModalOpen(false)}>Đóng</Button>
            </div>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Stat({
  value,
  label,
  icon,
  onClick,
  title,
}: {
  value: number
  label: string
  icon: ReactNode
  onClick?: () => void
  title?: string
}) {
  return (
    <div
      onClick={onClick}
      title={title}
      className={`rounded-lg bg-background p-4 transition-all ${
        onClick ? 'cursor-pointer hover:bg-surface-elevated hover:shadow-sm border border-transparent hover:border-primary/40' : ''
      }`}
    >
      <div className="flex items-center justify-between">
        <span className="text-primary">{icon}</span>
        {onClick && <span className="text-[10px] text-primary font-semibold">Chi tiết →</span>}
      </div>
      <p className="mt-2 font-heading text-2xl font-bold text-navy">
        {String(value).padStart(2, '0')}
      </p>
      <p className="text-xs text-text-muted">{label}</p>
    </div>
  )
}
