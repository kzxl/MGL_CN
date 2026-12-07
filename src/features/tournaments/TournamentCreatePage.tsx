import { useMemo, useState } from 'react'
import { ArrowLeft, Plus, Trash2, Trophy } from 'lucide-react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'

import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ImageUploadField } from '@/components/ui/ImageUploadField'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/toast-context'
import { useAuth } from '@/features/auth/AuthContext'
import { useClubs } from '@/features/clubs/club-query'
import { useCreateTournament } from './tournament-query'
import {
  defaultFormatForTournamentKind,
  formatsForTournamentKind,
  TOURNAMENT_FORMAT_LABELS,
  TOURNAMENT_KIND_LABELS,
  type ParticipantType,
  type TournamentFormat,
  type TournamentKind,
  type TournamentScope,
  type TournamentSportInput,
} from './tournament-types'

interface SportDraft {
  key: string
  name: string
  participantType: ParticipantType
  format: TournamentFormat
  /** Giữ lựa chọn thủ công khi đổi loại hình; chỉ đổi mặc định nếu chưa chọn. */
  formatTouched: boolean
  teamSize: string
  maxParticipants: string
}

function toVietnamIso(localValue: string): string {
  const trimmed = localValue.trim()
  if (!trimmed) return ''
  if (/[zZ]$|[+-]\d{2}:\d{2}$/.test(trimmed)) return trimmed
  return `${trimmed.length === 16 ? `${trimmed}:00` : trimmed}+07:00`
}

function newSport(kind: TournamentKind): SportDraft {
  return {
    key: crypto.randomUUID(),
    name: '',
    participantType: 'INDIVIDUAL',
    format: defaultFormatForTournamentKind(kind),
    formatTouched: false,
    teamSize: '1',
    maxParticipants: '',
  }
}

function formatOptionsForKind(kind: TournamentKind) {
  return formatsForTournamentKind(kind).map((value) => ({
    value,
    label: TOURNAMENT_FORMAT_LABELS[value],
  }))
}

export function TournamentCreatePage() {
  const { user } = useAuth()
  const { toast } = useToast()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const clubsQuery = useClubs({ q: '', category: '', joinedOnly: false })
  const createMutation = useCreateTournament()

  const canCompany = user?.roles.some((role) => role === 'HR' || role === 'ADMIN') ?? false
  const canClub = user?.roles.some((role) => role === 'CLUB_LEADER' || role === 'ADMIN') ?? false
  const clubs = useMemo(() => {
    const all = clubsQuery.data ?? []
    if (user?.roles.includes('ADMIN')) return all
    return all.filter((club) => club.leaderUserId === user?.id)
  }, [clubsQuery.data, user])

  const initialKind: TournamentKind =
    searchParams.get('kind') === 'FOLK_GAMES' ? 'FOLK_GAMES' : 'SPORTS_FESTIVAL'
  const [scope, setScope] = useState<TournamentScope>(canCompany ? 'COMPANY' : 'CLUB')
  const [kind, setKind] = useState<TournamentKind>(initialKind)
  const [clubId, setClubId] = useState('')
  const [name, setName] = useState('')
  const [description, setDescription] = useState('')
  const [location, setLocation] = useState('')
  const [registrationDeadline, setRegistrationDeadline] = useState('')
  const [startsAt, setStartsAt] = useState('')
  const [endsAt, setEndsAt] = useState('')
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [sports, setSports] = useState<SportDraft[]>(() => [newSport(initialKind)])

  const scopeOptions = [
    ...(canCompany ? [{ value: 'COMPANY', label: 'Giải toàn công ty' }] : []),
    ...(canClub ? [{ value: 'CLUB', label: 'Giải nội bộ CLB' }] : []),
  ]

  function updateSport(key: string, patch: Partial<SportDraft>) {
    setSports((current) =>
      current.map((sport) =>
        sport.key === key
          ? { ...sport, ...patch, ...(patch.format ? { formatTouched: true } : {}) }
          : sport,
      ),
    )
  }

  function changeKind(nextKind: TournamentKind) {
    setKind(nextKind)
    const allowedFormats = formatsForTournamentKind(nextKind)
    const defaultFormat = defaultFormatForTournamentKind(nextKind)
    setSports((current) =>
      current.map((sport) => {
        if (!sport.formatTouched || !allowedFormats.includes(sport.format)) {
          return { ...sport, format: defaultFormat }
        }
        return sport
      }),
    )
  }

  async function submit() {
    if (!name.trim() || !description.trim() || !location.trim()) {
      toast('Vui lòng nhập tên, mô tả và địa điểm giải đấu.', { variant: 'error' })
      return
    }
    if (!registrationDeadline || !startsAt || !endsAt) {
      toast('Vui lòng chọn đủ mốc thời gian.', { variant: 'error' })
      return
    }
    if (scope === 'CLUB' && !clubId) {
      toast('Vui lòng chọn câu lạc bộ.', { variant: 'error' })
      return
    }
    const startIso = toVietnamIso(startsAt)
    const endIso = toVietnamIso(endsAt)
    const deadlineIso = toVietnamIso(registrationDeadline)
    if (new Date(endIso) <= new Date(startIso)) {
      toast('Thời gian kết thúc phải sau thời gian bắt đầu.', { variant: 'error' })
      return
    }
    if (new Date(deadlineIso) > new Date(startIso)) {
      toast('Hạn đăng ký phải trước ngày bắt đầu.', { variant: 'error' })
      return
    }
    const sportInputs: TournamentSportInput[] = sports.map((sport) => ({
      name: sport.name.trim(),
      participantType: sport.participantType,
      format: sport.format,
      teamSize: sport.participantType === 'TEAM' ? Number(sport.teamSize) : 1,
      ...(sport.maxParticipants ? { maxParticipants: Number(sport.maxParticipants) } : {}),
    }))
    if (sportInputs.some((sport) => !sport.name)) {
      toast('Mỗi môn thi đấu cần có tên.', { variant: 'error' })
      return
    }
    if (
      sportInputs.some(
        (sport) => sport.participantType === 'TEAM' && (!sport.teamSize || sport.teamSize < 1),
      )
    ) {
      toast('Số thành viên mỗi đội phải lớn hơn 0.', { variant: 'error' })
      return
    }

    try {
      const tournament = await createMutation.mutateAsync({
        name: name.trim(),
        description: description.trim(),
        scope,
        kind,
        ...(scope === 'CLUB' ? { clubId } : {}),
        location: location.trim(),
        registrationDeadline: deadlineIso,
        startsAt: startIso,
        endsAt: endIso,
        imageUrl,
        sports: sportInputs,
      })
      toast('Đã tạo giải đấu.', { variant: 'success' })
      void navigate(`/tournaments/${tournament.id}`)
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Không thể tạo giải đấu.', {
        variant: 'error',
      })
    }
  }

  return (
    <div className="mx-auto flex w-full max-w-5xl flex-col gap-5">
      <Link
        to="/tournaments"
        className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-text-muted hover:text-primary-strong"
      >
        <ArrowLeft aria-hidden="true" className="size-4" /> Giải đấu
      </Link>
      <header>
        <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary-strong">
          <Trophy aria-hidden="true" className="size-3.5" /> Tạo giải đấu
        </div>
        <h1 className="mt-3 font-heading text-3xl font-bold text-navy">Tạo giải đấu mới</h1>
        <p className="mt-2 max-w-2xl text-sm text-text-muted">
          {kind === 'FOLK_GAMES'
            ? 'Một giải có thể gồm nhiều trò chơi. Mỗi trò chọn cá nhân hoặc đội; mặc định loại trực tiếp, có thể dùng vòng tròn khi ít đội.'
            : 'Một giải có thể gồm nhiều môn. Mỗi môn chọn cá nhân hoặc đội và một trong bốn thể thức, kể cả vòng tròn khi ít đội.'}
        </p>
      </header>

      <Card className="space-y-5">
        <div className="grid gap-4 md:grid-cols-2">
          <Select
            label="Loại hình tổ chức"
            value={kind}
            onChange={(event) => changeKind(event.target.value as TournamentKind)}
            options={Object.entries(TOURNAMENT_KIND_LABELS).map(([value, label]) => ({
              value,
              label,
            }))}
          />
          {scopeOptions.length > 1 && (
            <Select
              label="Phạm vi giải"
              value={scope}
              onChange={(event) => setScope(event.target.value as TournamentScope)}
              options={scopeOptions}
            />
          )}
          {scope === 'CLUB' && (
            <Select
              label="Câu lạc bộ"
              value={clubId}
              onChange={(event) => setClubId(event.target.value)}
              placeholder="Chọn CLB"
              options={clubs.map((club) => ({ value: club.id, label: club.name }))}
            />
          )}
        </div>
        <Input
          required
          label="Tên giải"
          value={name}
          onChange={(event) => setName(event.target.value)}
          placeholder="Ví dụ: Hội thao Mỹ Lan 2026"
        />
        <Textarea
          required
          label="Mô tả / điều lệ"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={4}
          placeholder="Mục tiêu, đối tượng tham gia, quy định chính…"
        />
        <div className="grid gap-4 md:grid-cols-2">
          <Input
            required
            label="Địa điểm"
            value={location}
            onChange={(event) => setLocation(event.target.value)}
            placeholder="Nhà thi đấu, sân bóng…"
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
          disabled={createMutation.isPending}
        />
      </Card>

      <Card className="space-y-4">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="font-heading text-xl font-bold text-navy">
              {kind === 'FOLK_GAMES' ? 'Các trò chơi' : 'Các môn thi đấu'}
            </h2>
            <p className="text-sm text-text-muted">
              {kind === 'FOLK_GAMES'
                ? 'Mỗi trò chơi chọn hình thức và thể thức riêng; nên dùng loại trực tiếp nếu đông đội.'
                : 'Mỗi môn chọn hình thức và thể thức riêng; vòng tròn phù hợp khi có ít đội.'}
            </p>
          </div>
          <Button
            variant="secondary"
            size="sm"
            iconLeft={<Plus className="size-4" />}
            onClick={() => setSports((current) => [...current, newSport(kind)])}
          >
            {kind === 'FOLK_GAMES' ? 'Thêm trò chơi' : 'Thêm môn'}
          </Button>
        </div>

        {sports.map((sport, index) => (
          <div key={sport.key} className="rounded-xl border border-border bg-background p-4">
            <div className="flex items-center justify-between gap-2">
              <span className="text-sm font-bold text-navy">
                {kind === 'FOLK_GAMES' ? 'Trò chơi' : 'Môn'} {index + 1}
              </span>
              {sports.length > 1 && (
                <button
                  type="button"
                  aria-label={`Xóa ${kind === 'FOLK_GAMES' ? 'trò chơi' : 'môn'} ${index + 1}`}
                  onClick={() =>
                    setSports((current) => current.filter((item) => item.key !== sport.key))
                  }
                  className="inline-flex size-8 items-center justify-center rounded-sm text-error hover:bg-error/10"
                >
                  <Trash2 aria-hidden="true" className="size-4" />
                </button>
              )}
            </div>
            <div className="mt-3 grid gap-3 md:grid-cols-2 xl:grid-cols-5">
              <Input
                label={kind === 'FOLK_GAMES' ? 'Tên trò chơi' : 'Tên môn'}
                value={sport.name}
                onChange={(event) => updateSport(sport.key, { name: event.target.value })}
                placeholder={kind === 'FOLK_GAMES' ? 'Kéo co, nhảy bao bố…' : 'Cầu lông, bóng đá…'}
              />
              <Select
                label="Hình thức"
                value={sport.participantType}
                onChange={(event) =>
                  updateSport(sport.key, {
                    participantType: event.target.value as ParticipantType,
                    ...(event.target.value === 'INDIVIDUAL' ? { teamSize: '1' } : {}),
                  })
                }
                options={[
                  { value: 'INDIVIDUAL', label: 'Cá nhân' },
                  { value: 'TEAM', label: 'Theo đội' },
                ]}
              />
              <Select
                label="Thể thức"
                value={sport.format}
                onChange={(event) =>
                  updateSport(sport.key, { format: event.target.value as TournamentFormat })
                }
                options={formatOptionsForKind(kind)}
              />
              <Input
                label="Thành viên/đội"
                type="number"
                min="1"
                disabled={sport.participantType === 'INDIVIDUAL'}
                value={sport.participantType === 'INDIVIDUAL' ? '1' : sport.teamSize}
                onChange={(event) => updateSport(sport.key, { teamSize: event.target.value })}
              />
              <Input
                label="Số đội tối đa"
                type="number"
                min="2"
                value={sport.maxParticipants}
                onChange={(event) =>
                  updateSport(sport.key, { maxParticipants: event.target.value })
                }
                placeholder="Không giới hạn"
              />
            </div>
          </div>
        ))}
      </Card>

      <div className="flex justify-end">
        <Button loading={createMutation.isPending} onClick={() => void submit()}>
          Tạo giải đấu
        </Button>
      </div>
    </div>
  )
}
