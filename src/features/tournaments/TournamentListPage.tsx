import { CalendarDays, MapPin, Plus, Trophy, Users } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { CenteredSpinner } from '@/components/ui/CenteredSpinner'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { useAuth } from '@/features/auth/AuthContext'
import { formatFullDate } from '@/features/events/event-format'
import { useTournaments } from './tournament-query'
import {
  TOURNAMENT_KIND_LABELS,
  TOURNAMENT_STATUS_LABELS,
  type Tournament,
  type TournamentStatus,
} from './tournament-types'

function statusVariant(status: TournamentStatus) {
  if (status === 'REGISTRATION') return 'success' as const
  if (status === 'ONGOING') return 'info' as const
  if (status === 'CANCELLED') return 'error' as const
  return 'neutral' as const
}

function TournamentCard({ tournament }: { tournament: Tournament }) {
  return (
    <Link to={`/tournaments/${tournament.id}`} className="block">
      <Card interactive flush className="flex h-full flex-col overflow-hidden">
        {tournament.imageUrl && (
          <img
            src={tournament.imageUrl}
            alt={`Ảnh bìa ${tournament.name}`}
            className="h-40 w-full object-cover"
            loading="lazy"
          />
        )}
        <div className="flex flex-1 flex-col gap-4 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="flex items-center gap-3">
              <span className="grid size-11 place-items-center rounded-xl bg-primary/10 text-primary">
                <Trophy aria-hidden="true" className="size-5" />
              </span>
              <div>
                <h2 className="font-heading text-lg font-bold text-navy">{tournament.name}</h2>
                <p className="text-xs text-text-muted">
                  {tournament.scope === 'COMPANY'
                    ? 'Giải toàn công ty'
                    : `Giải CLB${tournament.clubName ? ` · ${tournament.clubName}` : ''}`}
                </p>
                <Badge variant="neutral" className="mt-1">
                  {TOURNAMENT_KIND_LABELS[tournament.kind]}
                </Badge>
              </div>
            </div>
            <Badge variant={statusVariant(tournament.status)}>
              {TOURNAMENT_STATUS_LABELS[tournament.status]}
            </Badge>
          </div>
          <p className="line-clamp-2 text-sm text-text-muted">{tournament.description}</p>
          <div className="mt-auto grid grid-cols-2 gap-2 rounded-lg bg-background p-3 text-xs text-text-muted">
            <span className="inline-flex items-center gap-1">
              <CalendarDays aria-hidden="true" className="size-3.5 text-primary" />
              {formatFullDate(tournament.startsAt)}
            </span>
            <span className="inline-flex items-center gap-1">
              <Users aria-hidden="true" className="size-3.5 text-teal" />
              {tournament.sportCount ?? 0} môn
            </span>
            <span className="col-span-2 inline-flex items-center gap-1">
              <MapPin aria-hidden="true" className="size-3.5 text-navy" />
              {tournament.location}
            </span>
          </div>
        </div>
      </Card>
    </Link>
  )
}

export function TournamentListPage() {
  const { user } = useAuth()
  const query = useTournaments()
  const canCreate =
    user?.roles.some((role) => role === 'HR' || role === 'ADMIN' || role === 'CLUB_LEADER') ?? false

  if (query.isPending) return <CenteredSpinner label="Đang tải giải đấu…" />
  if (query.isError)
    return <ErrorState title="Không thể tải giải đấu" onRetry={() => void query.refetch()} />

  const tournaments = query.data ?? []

  return (
    <div className="flex flex-col gap-6 pb-8">
      <header className="flex flex-col justify-between gap-4 md:flex-row md:items-end">
        <div>
          <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary-strong">
            <Trophy aria-hidden="true" className="size-3.5" /> Giải đấu nội bộ
          </div>
          <h1 className="mt-3 font-heading text-3xl font-bold text-navy">Giải đấu & Thi đấu</h1>
          <p className="mt-2 max-w-2xl text-sm text-text-muted">
            Giải CLB hoặc giải toàn công ty, nhiều môn, đăng ký cá nhân hoặc theo đội.
          </p>
        </div>
        {canCreate && (
          <Link
            to="/tournaments/new"
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg bg-primary px-5 text-sm font-bold text-white hover:bg-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
          >
            <Plus aria-hidden="true" className="size-4" />
            Tạo giải đấu
          </Link>
        )}
      </header>

      {tournaments.length === 0 ? (
        <EmptyState
          icon={<Trophy aria-hidden="true" className="size-10" />}
          title="Chưa có giải đấu"
          description="HR, ADMIN hoặc trưởng CLB có thể tạo giải đầu tiên."
        />
      ) : (
        <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
          {tournaments.map((tournament) => (
            <TournamentCard key={tournament.id} tournament={tournament} />
          ))}
        </div>
      )}
    </div>
  )
}
