import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { ArrowRight, CheckCircle2, Globe, Lock, ShieldCheck, Users } from 'lucide-react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { CenteredSpinner } from '@/components/ui/CenteredSpinner'
import { ErrorState } from '@/components/ui/ErrorState'
import { useToast } from '@/components/ui/toast-context'
import { clubKeys } from '@/features/clubs/club-query'
import type { ClubCategory } from '@/features/clubs/club-types'
import { CLUB_CATEGORY_LABELS } from '@/features/clubs/mock-clubs-data'
import { apiRequest } from '@/lib/api-client'

interface ClubInvitePreview {
  id: string
  name: string
  category: ClubCategory
  description: string
  leaderName: string
  imageUrl: string
  logoUrl: string | null
  visibility: 'PUBLIC' | 'PRIVATE'
  memberCount: number
  isJoined: boolean
}

export function ClubInvitePage() {
  const { code } = useParams<{ code: string }>()
  const navigate = useNavigate()
  const queryClient = useQueryClient()
  const { toast } = useToast()

  const previewQuery = useQuery({
    queryKey: ['club-invite', code ?? ''],
    queryFn: async () => {
      const res = await apiRequest<{ data: ClubInvitePreview }>(`/clubs/invite/${code}`)
      return res.data
    },
    enabled: Boolean(code),
    retry: false,
  })

  const joinMutation = useMutation({
    mutationFn: async () => {
      const res = await apiRequest<{
        data: { clubId: string; clubName: string; alreadyMember: boolean }
      }>(`/clubs/invite/${code}/join`, { method: 'POST' })
      return res.data
    },
    onSuccess: (data) => {
      void queryClient.invalidateQueries({ queryKey: clubKeys.all })
      toast(
        data.alreadyMember
          ? `Bạn đã là thành viên của ${data.clubName}.`
          : `Chào mừng bạn gia nhập ${data.clubName}!`,
        { variant: 'success' },
      )
      void navigate(`/clubs/${data.clubId}`, { replace: true })
    },
    onError: (err) => {
      toast(err instanceof Error ? err.message : 'Không thể tham gia CLB qua link mời.', {
        variant: 'error',
      })
    },
  })

  if (previewQuery.isPending) {
    return <CenteredSpinner label="Đang kiểm tra link mời câu lạc bộ…" />
  }

  if (previewQuery.isError || !previewQuery.data) {
    return (
      <div className="mx-auto max-w-lg py-10">
        <ErrorState
          title="Link mời không hợp lệ hoặc đã hết hiệu lực"
          description="Link mời này có thể đã bị Ban chủ nhiệm CLB thu hồi hoặc nhập sai. Vui lòng liên hệ Trưởng/Phó CLB để nhận link mới."
          action={
            <Link
              to="/clubs"
              className="inline-flex min-h-10 items-center rounded-lg bg-primary px-4 text-sm font-bold text-white hover:bg-primary-strong"
            >
              Về danh sách Câu lạc bộ
            </Link>
          }
        />
      </div>
    )
  }

  const club = previewQuery.data

  return (
    <div className="mx-auto max-w-2xl py-6">
      <Card flush className="overflow-hidden shadow-card">
        <div className="relative h-48 bg-background sm:h-56">
          <img src={club.imageUrl} alt={club.name} className="size-full object-cover" />
          <div className="absolute inset-0 bg-gradient-to-t from-navy/85 via-navy/30 to-transparent" />
          <div className="absolute right-4 top-4 flex items-center gap-2">
            {club.visibility === 'PRIVATE' ? (
              <span className="inline-flex items-center gap-1 rounded-full bg-navy/85 px-3 py-1 text-xs font-bold text-white">
                <Lock aria-hidden="true" className="size-3.5" /> Nhóm riêng tư
              </span>
            ) : (
              <span className="inline-flex items-center gap-1 rounded-full bg-surface/95 px-3 py-1 text-xs font-bold text-navy">
                <Globe aria-hidden="true" className="size-3.5" /> Công khai
              </span>
            )}
          </div>
          <div className="absolute inset-x-0 bottom-0 flex items-center gap-4 p-5 text-white">
            {club.logoUrl && (
              <img
                src={club.logoUrl}
                alt={`Logo ${club.name}`}
                className="size-16 shrink-0 rounded-xl border-2 border-white/90 bg-white object-cover shadow-md"
              />
            )}
            <div className="min-w-0">
              <span className="inline-block rounded-full bg-navy/65 px-2.5 py-0.5 text-[11px] font-bold uppercase tracking-wider text-white/95">
                {CLUB_CATEGORY_LABELS[club.category] ?? club.category}
              </span>
              <h1 className="mt-1 font-heading text-2xl font-bold drop-shadow-sm sm:text-3xl">
                {club.name}
              </h1>
            </div>
          </div>
        </div>

        <div className="space-y-5 p-6">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="success">
              <Users aria-hidden="true" className="mr-1 size-3.5" /> {club.memberCount} thành viên
            </Badge>
            <Badge variant="neutral">Trưởng CLB: {club.leaderName}</Badge>
            <Badge variant="info">
              <ShieldCheck aria-hidden="true" className="mr-1 size-3.5" /> Lời mời chính thức
            </Badge>
          </div>

          <p className="text-sm leading-relaxed text-text">{club.description}</p>

          <div className="flex flex-wrap items-center justify-end gap-3 border-t border-border pt-4">
            <Link
              to="/clubs"
              className="inline-flex min-h-11 items-center rounded-lg px-4 text-sm font-semibold text-text-muted hover:bg-background hover:text-navy"
            >
              Để sau
            </Link>
            {club.isJoined ? (
              <Link
                to={`/clubs/${club.id}`}
                className="inline-flex min-h-11 items-center gap-2 rounded-lg bg-teal px-5 text-sm font-bold text-white hover:opacity-90"
              >
                <CheckCircle2 aria-hidden="true" className="size-4" />
                Bạn đã là thành viên · Vào CLB ngay
              </Link>
            ) : (
              <Button loading={joinMutation.isPending} onClick={() => joinMutation.mutate()}>
                Tham gia CLB qua link mời
                <ArrowRight aria-hidden="true" className="size-4" />
              </Button>
            )}
          </div>
        </div>
      </Card>
    </div>
  )
}
