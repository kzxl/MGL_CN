import { useState } from 'react'
import { ArrowRight, Check, HeartPulse, Info, ShieldCheck, Users } from 'lucide-react'
import { useNavigate } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { CenteredSpinner } from '@/components/ui/CenteredSpinner'
import { useToast } from '@/components/ui/toast-context'
import { useAssignMhcClub, useMhcMe } from '@/features/mhc/mhc-query'
import { cn } from '@/lib/cn'

const CATEGORY_LABELS: Record<string, string> = {
  SPORT: 'Thể thao',
  LEARNING: 'Học tập',
  ART: 'Nghệ thuật',
  LIFESTYLE: 'Đời sống',
  VOLUNTEER: 'Thiện nguyện',
}

export function MhcClubSelectionPage() {
  const meQuery = useMhcMe()
  const assign = useAssignMhcClub()
  const navigate = useNavigate()
  const { toast } = useToast()
  const [selected, setSelected] = useState('')
  const [reason, setReason] = useState('')
  const [error, setError] = useState('')

  const me = meQuery.data
  const effectiveSelected = selected || me?.assignment?.clubId || ''

  if (meQuery.isPending) return <CenteredSpinner label="Đang tải hội viên MHC…" />
  if (meQuery.isError)
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-16">
        <Card className="p-6 text-center">
          <p className="font-bold text-navy">Không tải được thông tin Hội MHC</p>
          <p className="mt-2 text-sm text-text-muted">Vui lòng thử lại sau.</p>
          <Button
            className="mt-4"
            onClick={() => {
              void meQuery.refetch()
            }}
          >
            Thử lại
          </Button>
        </Card>
      </div>
    )

  if (!me?.isMember)
    return (
      <div className="mx-auto w-full max-w-2xl px-4 py-16">
        <Card className="p-8 text-center">
          <HeartPulse aria-hidden="true" className="mx-auto size-10 text-primary" />
          <h1 className="mt-4 font-heading text-2xl font-bold text-navy">
            Bạn không thuộc diện Hội MHC
          </h1>
          <p className="mt-2 text-sm text-text-muted">
            Hội MHC dành cho nhân viên cần tăng cường vận động theo kết quả khám sàng lọc sức khỏe.
            Bạn vẫn có thể tham gia các CLB thể thao một cách tự nguyện.
          </p>
          <Button className="mt-5" onClick={() => void navigate('/clubs')}>
            Khám phá câu lạc bộ
          </Button>
        </Card>
      </div>
    )

  const clubs = me.eligibleClubs
  const current = me.assignment

  return (
    <div className="mx-auto w-full max-w-5xl px-4 py-8 sm:px-8">
      <div className="mb-6 flex flex-col gap-4 rounded-xl border border-border bg-surface p-5 shadow-card sm:p-7">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="primary">
            <HeartPulse aria-hidden="true" className="mr-1 size-3.5" /> Hội MHC
          </Badge>
          <Badge variant="info">Bắt buộc với hội viên</Badge>
        </div>
        <div>
          <h1 className="font-heading text-3xl font-bold text-navy">Chọn CLB rèn luyện của bạn</h1>
          <p className="mt-2 max-w-3xl text-sm leading-relaxed text-text-muted">
            Mỗi hội viên Hội MHC chọn <strong>01 CLB thể thao</strong> làm CLB rèn luyện chính thức.
            Lịch sinh hoạt của CLB sẽ tự động xuất hiện trong lịch cá nhân và được ghi nhận điểm
            danh. Bạn có thể đổi CLB bất kỳ lúc nào; lịch sử rèn luyện vẫn được giữ lại.
          </p>
        </div>
        {current && (
          <div className="flex items-start gap-2 rounded-lg border border-teal/25 bg-teal/5 p-3 text-sm text-teal">
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0" />
            <span>
              CLB hiện tại của bạn: <strong>{current.clubName}</strong>. Chọn CLB khác nếu muốn thay
              đổi.
            </span>
          </div>
        )}
      </div>

      {clubs.length === 0 ? (
        <Card className="p-6 text-center text-sm text-text-muted">
          <p>
            Chưa có CLB nào đủ điều kiện rèn luyện MHC. Vui lòng liên hệ Ban Văn hóa Doanh nghiệp
            hoặc tiếp tục vào cổng nội bộ.
          </p>
          <Button className="mt-4" onClick={() => void navigate('/', { replace: true })}>
            Vào trang chủ
          </Button>
        </Card>
      ) : (
        <fieldset>
          <legend className="sr-only">Danh sách CLB rèn luyện đủ điều kiện</legend>
          <div className="grid gap-4 md:grid-cols-2">
            {clubs.map((club) => {
              const isSelected = effectiveSelected === club.id
              return (
                <label
                  key={club.id}
                  className={cn(
                    'cursor-pointer rounded-xl border bg-surface p-5 shadow-card transition-colors',
                    isSelected
                      ? 'border-primary ring-2 ring-primary/20'
                      : 'border-border hover:border-primary/40',
                  )}
                >
                  <input
                    type="radio"
                    name="mhc-club"
                    value={club.id}
                    checked={isSelected}
                    onChange={() => setSelected(club.id)}
                    className="sr-only"
                  />
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <Badge variant="info">
                        {CATEGORY_LABELS[club.category] ?? club.category}
                      </Badge>
                      <h2 className="mt-2 font-heading text-lg font-bold text-navy">{club.name}</h2>
                    </div>
                    <span
                      aria-hidden="true"
                      className={cn(
                        'flex size-7 shrink-0 items-center justify-center rounded-full border',
                        isSelected
                          ? 'border-primary bg-primary text-white'
                          : 'border-border text-transparent',
                      )}
                    >
                      <Check className="size-4" />
                    </span>
                  </div>
                  <p className="mt-2 line-clamp-3 text-sm leading-relaxed text-text-muted">
                    {club.description}
                  </p>
                  <p className="mt-3 flex items-center gap-1.5 text-xs font-semibold text-teal">
                    <Users aria-hidden="true" className="size-3.5" />
                    {club.memberCount} thành viên
                  </p>
                </label>
              )
            })}
          </div>
        </fieldset>
      )}

      <Card className="mt-5 p-5">
        <label className="block text-sm font-bold text-navy" htmlFor="mhc-club-reason">
          Ghi chú / lý do chọn CLB (không bắt buộc)
        </label>
        <textarea
          id="mhc-club-reason"
          rows={3}
          maxLength={500}
          value={reason}
          onChange={(event) => setReason(event.target.value)}
          className="field-control mt-2 resize-none"
          placeholder="Ví dụ: phù hợp lịch làm việc, muốn cải thiện sức bền…"
        />
        {error && (
          <p role="alert" className="mt-3 rounded-lg bg-error/5 p-3 text-sm text-error">
            {error}
          </p>
        )}
        <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="flex items-center gap-1.5 text-xs text-text-muted">
            <ShieldCheck aria-hidden="true" className="size-3.5 text-teal" />
            Thông tin sức khỏe của bạn chỉ hiển thị với bạn và quản lý MHC.
          </p>
          <Button
            size="lg"
            loading={assign.isPending}
            disabled={!effectiveSelected}
            onClick={() => {
              if (!effectiveSelected) return
              setError('')
              assign.mutate(
                { clubId: effectiveSelected, reason: reason.trim() || undefined },
                {
                  onSuccess: (assignment) => {
                    toast(`Đã ghi nhận ${assignment.clubName} là CLB rèn luyện của bạn.`, {
                      variant: 'success',
                    })
                    void navigate('/mhc', { replace: true })
                  },
                  onError: (caught) => {
                    setError(
                      caught instanceof Error
                        ? caught.message
                        : 'Không thể lưu CLB rèn luyện. Vui lòng thử lại.',
                    )
                  },
                },
              )
            }}
          >
            Xác nhận CLB rèn luyện
            <ArrowRight aria-hidden="true" className="size-4" />
          </Button>
        </div>
      </Card>
    </div>
  )
}
