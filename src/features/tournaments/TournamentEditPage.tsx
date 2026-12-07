import { ArrowLeft, Save, Trash2, Trophy } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate, useParams } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { CenteredSpinner } from '@/components/ui/CenteredSpinner'
import { Dialog, DialogContent } from '@/components/ui/Dialog'
import { ErrorState } from '@/components/ui/ErrorState'
import { ImageUploadField } from '@/components/ui/ImageUploadField'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/toast-context'
import { useDeleteTournament, useTournament, useUpdateTournament } from './tournament-query'
import {
  TOURNAMENT_STATUS_LABELS,
  type Tournament,
  type TournamentStatus,
} from './tournament-types'

function toVietnamIso(localValue: string): string {
  const trimmed = localValue.trim()
  if (!trimmed) return ''
  if (/[zZ]$|[+-]\d{2}:\d{2}$/.test(trimmed)) return trimmed
  return `${trimmed.length === 16 ? `${trimmed}:00` : trimmed}+07:00`
}

function toDateTimeLocal(value: string): string {
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`
}

export function TournamentEditPage() {
  const { tournamentId } = useParams<{ tournamentId: string }>()
  const query = useTournament(tournamentId)

  if (query.isPending) return <CenteredSpinner label="Đang tải giải đấu…" />
  if (query.isError)
    return <ErrorState title="Không thể tải giải đấu" onRetry={() => void query.refetch()} />
  if (!query.data) return null
  if (!query.data.canManage)
    return (
      <ErrorState
        title="Bạn không có quyền sửa giải này"
        description="Chỉ BTC, HR hoặc ADMIN có quyền chỉnh sửa giải đấu."
      />
    )

  return <TournamentEditForm key={query.data.id} tournament={query.data} />
}

function TournamentEditForm({ tournament }: { tournament: Tournament }) {
  const { toast } = useToast()
  const navigate = useNavigate()
  const updateMutation = useUpdateTournament(tournament.id)
  const deleteMutation = useDeleteTournament(tournament.id)
  const [name, setName] = useState(tournament.name)
  const [description, setDescription] = useState(tournament.description)
  const [location, setLocation] = useState(tournament.location)
  const [registrationDeadline, setRegistrationDeadline] = useState(
    toDateTimeLocal(tournament.registrationDeadline),
  )
  const [startsAt, setStartsAt] = useState(toDateTimeLocal(tournament.startsAt))
  const [endsAt, setEndsAt] = useState(toDateTimeLocal(tournament.endsAt))
  const [status, setStatus] = useState<TournamentStatus>(tournament.status)
  const [imageUrl, setImageUrl] = useState<string | null>(tournament.imageUrl ?? null)
  const [deleteOpen, setDeleteOpen] = useState(false)

  async function save() {
    if (!name.trim() || !description.trim() || !location.trim()) {
      toast('Vui lòng nhập tên, mô tả và địa điểm giải đấu.', { variant: 'error' })
      return
    }
    const startIso = toVietnamIso(startsAt)
    const endIso = toVietnamIso(endsAt)
    const deadlineIso = toVietnamIso(registrationDeadline)
    if (!startIso || !endIso || !deadlineIso) {
      toast('Vui lòng chọn đủ mốc thời gian.', { variant: 'error' })
      return
    }
    if (new Date(endIso) <= new Date(startIso)) {
      toast('Thời gian kết thúc phải sau thời gian bắt đầu.', { variant: 'error' })
      return
    }
    if (new Date(deadlineIso) > new Date(startIso)) {
      toast('Hạn đăng ký phải trước ngày bắt đầu.', { variant: 'error' })
      return
    }
    try {
      await updateMutation.mutateAsync({
        name: name.trim(),
        description: description.trim(),
        location: location.trim(),
        registrationDeadline: deadlineIso,
        startsAt: startIso,
        endsAt: endIso,
        status,
        imageUrl,
      })
      toast('Đã cập nhật giải đấu.', { variant: 'success' })
      void navigate(`/tournaments/${tournament.id}`)
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Không thể cập nhật giải đấu.', {
        variant: 'error',
      })
    }
  }

  async function remove() {
    try {
      await deleteMutation.mutateAsync()
      toast('Đã xóa giải đấu.', { variant: 'success' })
      void navigate('/tournaments', { replace: true })
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Không thể xóa giải đấu.', {
        variant: 'error',
      })
      setDeleteOpen(false)
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <Link
        to={`/tournaments/${tournament.id}`}
        className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-text-muted hover:text-primary-strong"
      >
        <ArrowLeft aria-hidden="true" className="size-4" /> Chi tiết giải đấu
      </Link>
      <header>
        <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary-strong">
          <Trophy aria-hidden="true" className="size-3.5" /> Quản lý giải đấu
        </div>
        <h1 className="mt-3 font-heading text-3xl font-bold text-navy">Chỉnh sửa giải đấu</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-text-muted">
          Cập nhật thông tin chung, trạng thái và ảnh bìa. Các môn thi đấu, đăng ký và kết quả hiện
          có được giữ nguyên.
        </p>
      </header>

      <Card className="space-y-5">
        <div className="grid gap-3 rounded-lg bg-background p-3 text-sm text-text-muted sm:grid-cols-3">
          <span>
            Loại hình:{' '}
            <strong className="text-navy">
              {tournament.kind === 'FOLK_GAMES' ? 'Trò chơi nhân gian' : 'Hội thao'}
            </strong>
          </span>
          <span>
            Phạm vi:{' '}
            <strong className="text-navy">
              {tournament.scope === 'COMPANY' ? 'Toàn công ty' : 'Nội bộ CLB'}
            </strong>
          </span>
          <span>
            Số môn: <strong className="text-navy">{tournament.sports?.length ?? 0}</strong>
          </span>
        </div>
        <Input
          required
          label="Tên giải"
          value={name}
          onChange={(event) => setName(event.target.value)}
        />
        <Textarea
          required
          label="Mô tả / điều lệ"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={5}
        />
        <div className="grid gap-4 md:grid-cols-2">
          <Input
            required
            label="Địa điểm"
            value={location}
            onChange={(event) => setLocation(event.target.value)}
          />
          <Select
            label="Trạng thái"
            value={status}
            onChange={(event) => setStatus(event.target.value as TournamentStatus)}
            options={Object.entries(TOURNAMENT_STATUS_LABELS).map(([value, label]) => ({
              value,
              label,
            }))}
          />
          <Input
            required
            type="datetime-local"
            label="Hạn đăng ký"
            value={registrationDeadline}
            onChange={(event) => setRegistrationDeadline(event.target.value)}
          />
          <Input
            required
            type="datetime-local"
            label="Bắt đầu giải"
            value={startsAt}
            onChange={(event) => setStartsAt(event.target.value)}
          />
          <Input
            required
            type="datetime-local"
            label="Kết thúc dự kiến"
            value={endsAt}
            onChange={(event) => setEndsAt(event.target.value)}
          />
        </div>
        <ImageUploadField
          label="Ảnh bìa giải đấu"
          value={imageUrl}
          onChange={setImageUrl}
          disabled={updateMutation.isPending || deleteMutation.isPending}
        />
        {tournament.sports && tournament.sports.length > 0 && (
          <div>
            <p className="text-sm font-bold text-navy">Các môn hiện có</p>
            <div className="mt-2 flex flex-wrap gap-2">
              {tournament.sports.map((sport) => (
                <Badge key={sport.id} variant="neutral">
                  {sport.name}
                </Badge>
              ))}
            </div>
          </div>
        )}
      </Card>

      <div className="flex flex-wrap justify-between gap-3">
        <Button
          type="button"
          variant="danger"
          iconLeft={<Trash2 className="size-4" />}
          disabled={updateMutation.isPending}
          onClick={() => setDeleteOpen(true)}
        >
          Xóa giải đấu
        </Button>
        <div className="flex gap-2">
          <Button
            variant="secondary"
            onClick={() => void navigate(`/tournaments/${tournament.id}`)}
          >
            Hủy
          </Button>
          <Button
            loading={updateMutation.isPending}
            iconLeft={<Save className="size-4" />}
            onClick={() => void save()}
          >
            Lưu thay đổi
          </Button>
        </div>
      </div>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent
          title="Xóa giải đấu?"
          description={`Giải “${tournament.name}” và toàn bộ môn, đăng ký, trận đấu liên quan sẽ bị xóa. Thao tác này không thể hoàn tác.`}
        >
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
              Hủy
            </Button>
            <Button
              variant="danger"
              loading={deleteMutation.isPending}
              onClick={() => void remove()}
            >
              Xóa giải đấu
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </div>
  )
}
