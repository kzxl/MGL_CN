import { useMemo, useState } from 'react'
import {
  CalendarDays,
  CheckCircle2,
  MapPin,
  Medal,
  Pencil,
  Plus,
  Trophy,
  Users,
  ZoomIn,
} from 'lucide-react'
import { Link, useParams } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { CenteredSpinner } from '@/components/ui/CenteredSpinner'
import { Dialog, DialogContent } from '@/components/ui/Dialog'
import { ErrorState } from '@/components/ui/ErrorState'
import { ImageLightbox, type LightboxImage } from '@/components/ui/ImageLightbox'
import { Input } from '@/components/ui/Input'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/toast-context'
import { useAuth } from '@/features/auth/AuthContext'
import { formatFullDate, getVietnamDateParts } from '@/features/events/event-format'
import {
  useAddTeamMember,
  useGenerateSchedule,
  useRegisterIndividual,
  useRegisterTeam,
  useTournament,
  useUpdateMatchScore,
} from './tournament-query'
import {
  TOURNAMENT_FORMAT_LABELS,
  TOURNAMENT_KIND_LABELS,
  TOURNAMENT_STATUS_LABELS,
  type TournamentMatch,
  type TournamentParticipant,
  type TournamentSport,
} from './tournament-types'

function statusVariant(status: keyof typeof TOURNAMENT_STATUS_LABELS) {
  if (status === 'REGISTRATION') return 'success' as const
  if (status === 'ONGOING') return 'info' as const
  if (status === 'CANCELLED') return 'error' as const
  return 'neutral' as const
}

function participantTypeLabel(type: TournamentSport['participantType']) {
  return type === 'TEAM' ? 'Theo đội' : 'Cá nhân'
}

function MatchScoreRow({
  match,
  canManage,
  saving,
  onSave,
}: {
  match: TournamentMatch
  canManage: boolean
  saving: boolean
  onSave: (scoreA: number, scoreB: number) => void
}) {
  const [scoreA, setScoreA] = useState(match.scoreA?.toString() ?? '')
  const [scoreB, setScoreB] = useState(match.scoreB?.toString() ?? '')
  const completed = match.status === 'COMPLETED'
  return (
    <tr className="border-t border-border">
      <td className="p-3 text-xs text-text-muted">
        {match.groupName ? `Bảng ${match.groupName}` : `Vòng ${match.round}`}
      </td>
      <td className="p-3 text-xs text-text-muted">#{match.matchNo}</td>
      <td className="p-3 text-sm font-semibold text-navy">{match.participantAName}</td>
      <td className="p-3 text-center">
        {canManage ? (
          <div className="flex items-center justify-center gap-1">
            <input
              aria-label={`Điểm ${match.participantAName}`}
              type="number"
              min="0"
              value={scoreA}
              onChange={(event) => setScoreA(event.target.value)}
              className="h-9 w-14 rounded-sm border border-border bg-surface px-2 text-center text-sm"
            />
            <span className="text-text-muted">-</span>
            <input
              aria-label={`Điểm ${match.participantBName}`}
              type="number"
              min="0"
              value={scoreB}
              onChange={(event) => setScoreB(event.target.value)}
              className="h-9 w-14 rounded-sm border border-border bg-surface px-2 text-center text-sm"
            />
            <Button
              size="sm"
              loading={saving}
              disabled={!scoreA || !scoreB}
              onClick={() => onSave(Number(scoreA), Number(scoreB))}
            >
              Lưu
            </Button>
          </div>
        ) : completed ? (
          <span className="font-heading text-base font-bold text-navy">
            {match.scoreA ?? 0} - {match.scoreB ?? 0}
          </span>
        ) : (
          <span className="text-xs text-text-muted">Chưa đấu</span>
        )}
      </td>
      <td className="p-3 text-sm font-semibold text-navy">{match.participantBName}</td>
      <td className="p-3 text-xs text-text-muted">
        {match.startsAt
          ? `${formatFullDate(match.startsAt)} · ${getVietnamDateParts(match.startsAt).hhmm}`
          : 'Chưa xếp giờ'}
      </td>
      <td className="p-3">
        {completed ? (
          <Badge variant="success">Đã có kết quả</Badge>
        ) : (
          <Badge variant="neutral">Chưa đấu</Badge>
        )}
      </td>
    </tr>
  )
}

function TeamMemberAdder({
  tournamentId,
  participant,
  maxSize,
}: {
  tournamentId: string
  participant: TournamentParticipant
  maxSize: number
}) {
  const { toast } = useToast()
  const [code, setCode] = useState('')
  const addMember = useAddTeamMember(tournamentId)
  if (participant.members.length >= maxSize) return null
  return (
    <form
      className="mt-2 flex gap-2"
      onSubmit={(event) => {
        event.preventDefault()
        if (!code.trim()) return
        addMember.mutate(
          { participantId: participant.id, employeeCode: code.trim().toUpperCase() },
          {
            onSuccess: () => {
              setCode('')
              toast('Đã thêm thành viên vào đội.', { variant: 'success' })
            },
            onError: (error) =>
              toast(error instanceof Error ? error.message : 'Không thể thêm thành viên.', {
                variant: 'error',
              }),
          },
        )
      }}
    >
      <Input
        label="Thêm thành viên"
        value={code}
        onChange={(event) => setCode(event.target.value)}
        placeholder="Mã nhân viên"
      />
      <Button type="submit" size="sm" loading={addMember.isPending} className="self-end">
        Thêm
      </Button>
    </form>
  )
}

function SportSection({
  tournamentId,
  sport,
  canManage,
  canRegister,
  employeeId,
  userId,
}: {
  tournamentId: string
  sport: TournamentSport
  canManage: boolean
  canRegister: boolean
  employeeId: string
  userId: string
}) {
  const { toast } = useToast()
  const registerIndividual = useRegisterIndividual(tournamentId)
  const registerTeam = useRegisterTeam(tournamentId)
  const generateSchedule = useGenerateSchedule(tournamentId)
  const updateScore = useUpdateMatchScore(tournamentId)
  const [teamDialogOpen, setTeamDialogOpen] = useState(false)
  const [teamName, setTeamName] = useState('')
  const [memberCodes, setMemberCodes] = useState('')

  const myParticipant = sport.participants.find((participant) =>
    participant.kind === 'INDIVIDUAL'
      ? participant.employeeId === employeeId
      : participant.members.some((member) => member.employeeId === employeeId),
  )
  const isCaptain = myParticipant?.captainUserId === userId
  const registrationOpen = canRegister && sport.registrationOpen !== false
  const canGenerate = canManage && !(sport.format === 'ROUND_ROBIN' && sport.matches.length > 0)
  const standings = sport.standings ?? []
  const groupNames = [
    ...new Set(
      sport.matches
        .map((match) => match.groupName)
        .filter((name): name is string => Boolean(name) && name !== 'KNOCKOUT'),
    ),
  ]
  const knockoutMatches = sport.matches.filter((match) => match.groupName === 'KNOCKOUT')
  const knockoutRounds = [...new Set(knockoutMatches.map((match) => match.round))].sort(
    (a, b) => a - b,
  )
  const rounds = [...new Set(sport.matches.map((match) => match.round))].sort((a, b) => a - b)

  const register = () => {
    if (sport.participantType === 'INDIVIDUAL') {
      registerIndividual.mutate(sport.id, {
        onSuccess: () => toast('Đã đăng ký môn thi đấu.', { variant: 'success' }),
        onError: (error) =>
          toast(error instanceof Error ? error.message : 'Không thể đăng ký.', {
            variant: 'error',
          }),
      })
    } else {
      setTeamDialogOpen(true)
    }
  }

  const saveScore = (matchId: string, scoreA: number, scoreB: number) => {
    updateScore.mutate(
      { matchId, scoreA, scoreB },
      {
        onSuccess: () => toast('Đã lưu tỷ số.', { variant: 'success' }),
        onError: (error) =>
          toast(error instanceof Error ? error.message : 'Không thể lưu tỷ số.', {
            variant: 'error',
          }),
      },
    )
  }

  return (
    <div className="flex flex-col gap-5">
      <Card className="flex flex-col gap-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-heading text-2xl font-bold text-navy">{sport.name}</h2>
              <Badge variant="info">{participantTypeLabel(sport.participantType)}</Badge>
              <Badge variant="neutral">{TOURNAMENT_FORMAT_LABELS[sport.format]}</Badge>
            </div>
            <p className="mt-1 text-sm text-text-muted">
              {sport.participants.filter((participant) => participant.status === 'APPROVED').length}
              {sport.maxParticipants ? `/${sport.maxParticipants}` : ''} đăng ký
              {sport.participantType === 'TEAM' ? ` · ${sport.teamSize} người/đội` : ''}
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            {canManage && canGenerate && (
              <Button
                variant="secondary"
                size="sm"
                loading={generateSchedule.isPending}
                onClick={() =>
                  generateSchedule.mutate(sport.id, {
                    onSuccess: (result) => toast(result.message, { variant: 'success' }),
                    onError: (error) =>
                      toast(error instanceof Error ? error.message : 'Không thể tạo lịch.', {
                        variant: 'error',
                      }),
                  })
                }
              >
                {sport.matches.length === 0 ? 'Tạo lịch thi đấu' : 'Sinh vòng tiếp theo'}
              </Button>
            )}
            {registrationOpen && !myParticipant && (
              <Button size="sm" onClick={register} loading={registerIndividual.isPending}>
                <Plus aria-hidden="true" className="size-4" />
                {sport.participantType === 'TEAM' ? 'Đăng ký đội' : 'Đăng ký cá nhân'}
              </Button>
            )}
            {myParticipant && (
              <Badge variant="success">
                <CheckCircle2 aria-hidden="true" className="mr-1 size-3.5" /> Đã đăng ký
              </Badge>
            )}
          </div>
        </div>

        <div>
          <h3 className="text-sm font-bold text-navy">Danh sách tham gia</h3>
          {sport.participants.length === 0 ? (
            <p className="mt-2 text-sm text-text-muted">Chưa có ai đăng ký môn này.</p>
          ) : (
            <div className="mt-3 grid gap-3 md:grid-cols-2">
              {sport.participants.map((participant) => (
                <div
                  key={participant.id}
                  className="rounded-lg border border-border bg-background p-3"
                >
                  <div className="flex items-center gap-2">
                    <Users aria-hidden="true" className="size-4 text-primary" />
                    <span className="font-bold text-navy">{participant.name}</span>
                    {participant.kind === 'TEAM' && (
                      <span className="text-xs text-text-muted">
                        {participant.members.length}/{sport.teamSize} thành viên
                      </span>
                    )}
                  </div>
                  {participant.members.length > 0 && (
                    <p className="mt-1 text-xs text-text-muted">
                      {participant.members.map((member) => member.name).join(' · ')}
                    </p>
                  )}
                  {(canManage || (isCaptain && participant.id === myParticipant?.id)) &&
                    participant.kind === 'TEAM' && (
                      <TeamMemberAdder
                        tournamentId={tournamentId}
                        participant={participant}
                        maxSize={sport.teamSize}
                      />
                    )}
                </div>
              ))}
            </div>
          )}
        </div>
      </Card>

      <Card>
        <div className="flex items-center justify-between gap-3">
          <h3 className="font-heading text-xl font-bold text-navy">Lịch thi đấu</h3>
          <span className="text-xs text-text-muted">{sport.matches.length} trận</span>
        </div>
        {sport.matches.length === 0 ? (
          <p className="mt-3 text-sm text-text-muted">
            Chưa có lịch. BTC bấm “Tạo lịch thi đấu” sau khi chốt danh sách tham gia.
          </p>
        ) : (
          <div className="mt-4 flex flex-col gap-5">
            {groupNames.map((groupName) => (
              <div key={groupName}>
                <h4 className="mb-2 text-sm font-bold text-primary-strong">Bảng {groupName}</h4>
                <MatchTable
                  matches={sport.matches.filter((match) => match.groupName === groupName)}
                  canManage={canManage}
                  saving={updateScore.isPending}
                  onSave={saveScore}
                />
              </div>
            ))}
            {knockoutRounds.map((round) => (
              <div key={`knockout-${round}`}>
                <h4 className="mb-2 text-sm font-bold text-primary-strong">
                  Loại trực tiếp · Vòng {round}
                </h4>
                <MatchTable
                  matches={knockoutMatches.filter((match) => match.round === round)}
                  canManage={canManage}
                  saving={updateScore.isPending}
                  onSave={saveScore}
                />
              </div>
            ))}
            {groupNames.length === 0 &&
              knockoutMatches.length === 0 &&
              rounds.map((round) => (
                <div key={round}>
                  <h4 className="mb-2 text-sm font-bold text-primary-strong">Vòng {round}</h4>
                  <MatchTable
                    matches={sport.matches.filter((match) => match.round === round)}
                    canManage={canManage}
                    saving={updateScore.isPending}
                    onSave={saveScore}
                  />
                </div>
              ))}
          </div>
        )}
      </Card>

      {standings.length > 0 && sport.format !== 'KNOCKOUT' && (
        <Card>
          <h3 className="flex items-center gap-2 font-heading text-xl font-bold text-navy">
            <Medal aria-hidden="true" className="size-5 text-gold" /> Bảng xếp hạng
          </h3>
          <div className="mt-4 overflow-x-auto">
            <table className="w-full min-w-[640px] text-left text-sm">
              <thead className="bg-background text-xs uppercase text-text-muted">
                <tr>
                  <th className="p-3">#</th>
                  <th className="p-3">Đội / Cá nhân</th>
                  <th className="p-3 text-center">Trận</th>
                  <th className="p-3 text-center">Thắng</th>
                  <th className="p-3 text-center">Hòa</th>
                  <th className="p-3 text-center">Thua</th>
                  <th className="p-3 text-center">HS</th>
                  <th className="p-3 text-center">Điểm</th>
                </tr>
              </thead>
              <tbody>
                {standings.map((row, index) => (
                  <tr key={row.participantId} className="border-t border-border">
                    <td className="p-3 font-bold text-primary">{index + 1}</td>
                    <td className="p-3 font-semibold text-navy">{row.name}</td>
                    <td className="p-3 text-center">{row.played}</td>
                    <td className="p-3 text-center">{row.won}</td>
                    <td className="p-3 text-center">{row.drawn}</td>
                    <td className="p-3 text-center">{row.lost}</td>
                    <td className="p-3 text-center">{row.difference}</td>
                    <td className="p-3 text-center font-bold text-primary">{row.points}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </Card>
      )}

      <Dialog open={teamDialogOpen} onOpenChange={setTeamDialogOpen}>
        <DialogContent
          title={`Đăng ký đội — ${sport.name}`}
          description={`Mỗi đội tối đa ${sport.teamSize} thành viên. Bạn sẽ là đội trưởng.`}
        >
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              if (!teamName.trim()) return
              registerTeam.mutate(
                {
                  sportId: sport.id,
                  teamName: teamName.trim(),
                  memberEmployeeIds: memberCodes
                    .split(/[\s,;]+/)
                    .map((code) => code.trim().toUpperCase())
                    .filter(Boolean),
                },
                {
                  onSuccess: () => {
                    setTeamDialogOpen(false)
                    setTeamName('')
                    setMemberCodes('')
                    toast('Đã đăng ký đội.', { variant: 'success' })
                  },
                  onError: (error) =>
                    toast(error instanceof Error ? error.message : 'Không thể đăng ký đội.', {
                      variant: 'error',
                    }),
                },
              )
            }}
          >
            <Input
              required
              label="Tên đội"
              value={teamName}
              onChange={(event) => setTeamName(event.target.value)}
              placeholder="Ví dụ: Đội Sấm Sét"
            />
            <Textarea
              label="Mã nhân viên thành viên (tuỳ chọn)"
              value={memberCodes}
              onChange={(event) => setMemberCodes(event.target.value)}
              rows={3}
              placeholder="MLG00033, MLG00060…"
            />
            <Button type="submit" fullWidth loading={registerTeam.isPending}>
              Xác nhận đăng ký đội
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function MatchTable({
  matches,
  canManage,
  saving,
  onSave,
}: {
  matches: TournamentMatch[]
  canManage: boolean
  saving: boolean
  onSave: (matchId: string, scoreA: number, scoreB: number) => void
}) {
  return (
    <div className="overflow-x-auto">
      <table className="w-full min-w-[860px] text-left text-sm">
        <thead className="bg-background text-xs uppercase text-text-muted">
          <tr>
            <th className="p-3">Vòng</th>
            <th className="p-3">Trận</th>
            <th className="p-3">Đội / Cá nhân A</th>
            <th className="p-3 text-center">Tỷ số</th>
            <th className="p-3">Đội / Cá nhân B</th>
            <th className="p-3">Thời gian</th>
            <th className="p-3">Trạng thái</th>
          </tr>
        </thead>
        <tbody>
          {matches.map((match) => (
            <MatchScoreRow
              key={match.id}
              match={match}
              canManage={canManage}
              saving={saving}
              onSave={(scoreA, scoreB) => onSave(match.id, scoreA, scoreB)}
            />
          ))}
        </tbody>
      </table>
    </div>
  )
}

export function TournamentDetailPage() {
  const { tournamentId } = useParams<{ tournamentId: string }>()
  const { user } = useAuth()
  const query = useTournament(tournamentId)
  const [selectedSportId, setSelectedSportId] = useState('')
  const [lightboxImage, setLightboxImage] = useState<LightboxImage | null>(null)

  const tournament = query.data
  const sports = useMemo(() => tournament?.sports ?? [], [tournament?.sports])
  const selectedSport = sports.find((sport) => sport.id === selectedSportId) ?? sports[0] ?? null

  if (query.isPending) return <CenteredSpinner label="Đang tải giải đấu…" />
  if (query.isError)
    return <ErrorState title="Không thể tải giải đấu" onRetry={() => void query.refetch()} />
  if (!tournament || !user) return null

  const canManage = Boolean(tournament.canManage)
  const canRegister = Boolean(tournament.canRegister)

  return (
    <div className="flex flex-col gap-6 pb-8">
      <Link
        to="/tournaments"
        className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-text-muted hover:text-primary-strong"
      >
        <Trophy aria-hidden="true" className="size-4" /> Giải đấu
      </Link>

      <Card className="border-primary/20 bg-gradient-to-br from-primary/5 via-surface to-surface">
        {tournament.imageUrl && (
          <div
            onClick={() =>
              setLightboxImage({
                src: tournament.imageUrl!,
                title: tournament.name,
                subtitle: TOURNAMENT_KIND_LABELS[tournament.kind],
              })
            }
            className="group relative mb-4 cursor-pointer overflow-hidden rounded-lg bg-background"
            title="Bấm để xem ảnh banner giải đấu phóng to"
          >
            <img
              src={tournament.imageUrl}
              alt={`Ảnh bìa ${tournament.name}`}
              className="h-52 w-full object-cover transition-transform duration-300 group-hover:scale-[1.01]"
            />
            <div className="absolute inset-0 flex items-center justify-center bg-navy/20 opacity-0 transition-opacity group-hover:opacity-100">
              <span className="inline-flex items-center gap-1.5 rounded-full bg-navy/75 px-3 py-1.5 text-xs font-semibold text-white backdrop-blur-sm shadow-md">
                <ZoomIn className="size-3.5" /> Bấm để xem ảnh phóng to
              </span>
            </div>
          </div>
        )}
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant={statusVariant(tournament.status)}>
                {TOURNAMENT_STATUS_LABELS[tournament.status]}
              </Badge>
              <Badge variant="info">
                {tournament.scope === 'COMPANY' ? 'Toàn công ty' : 'Nội bộ CLB'}
              </Badge>
              <Badge variant="neutral">{TOURNAMENT_KIND_LABELS[tournament.kind]}</Badge>
              {tournament.clubName && <Badge variant="neutral">{tournament.clubName}</Badge>}
            </div>
            <h1 className="mt-3 font-heading text-3xl font-bold text-navy">{tournament.name}</h1>
            <p className="mt-2 max-w-3xl text-sm leading-relaxed text-text-muted">
              {tournament.description}
            </p>
          </div>
          {canManage && (
            <div className="flex items-center gap-2">
              <Badge variant="primary">Bạn là BTC</Badge>
              <Link
                to={`/tournaments/${tournament.id}/edit`}
                className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-surface px-3 text-sm font-bold text-navy hover:border-primary/40"
              >
                <Pencil aria-hidden="true" className="size-4" />
                Sửa giải
              </Link>
            </div>
          )}
        </div>
        <div className="mt-4 grid gap-2 text-sm text-text-muted sm:grid-cols-3">
          <span className="inline-flex items-center gap-2">
            <CalendarDays aria-hidden="true" className="size-4 text-primary" />
            {formatFullDate(tournament.startsAt)} → {formatFullDate(tournament.endsAt)}
          </span>
          <span className="inline-flex items-center gap-2">
            <MapPin aria-hidden="true" className="size-4 text-teal" />
            {tournament.location}
          </span>
          <span className="inline-flex items-center gap-2">
            <Users aria-hidden="true" className="size-4 text-navy" />
            Hạn đăng ký: {formatFullDate(tournament.registrationDeadline)}
          </span>
        </div>
      </Card>

      {sports.length === 0 ? (
        <Card className="text-sm text-text-muted">Giải chưa có môn thi đấu.</Card>
      ) : (
        <>
          <div className="flex gap-2 overflow-x-auto">
            {sports.map((sport) => (
              <button
                key={sport.id}
                type="button"
                aria-pressed={selectedSport?.id === sport.id}
                onClick={() => setSelectedSportId(sport.id)}
                className={
                  selectedSport?.id === sport.id
                    ? 'shrink-0 rounded-full bg-primary px-4 py-2 text-sm font-bold text-white'
                    : 'shrink-0 rounded-full border border-border bg-surface px-4 py-2 text-sm font-semibold text-text-muted hover:text-navy'
                }
              >
                {sport.name}
              </button>
            ))}
          </div>
          {selectedSport && (
            <SportSection
              tournamentId={tournament.id}
              sport={selectedSport}
              canManage={canManage}
              canRegister={canRegister}
              employeeId={user.employeeId}
              userId={user.id}
            />
          )}
        </>
      )}

      <ImageLightbox image={lightboxImage} onClose={() => setLightboxImage(null)} />
    </div>
  )
}
