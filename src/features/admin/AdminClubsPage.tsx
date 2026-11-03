import { Search, Users } from 'lucide-react'
import { useState } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { Link } from 'react-router-dom'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/toast-context'
import { useAuth } from '@/features/auth/AuthContext'
import { CLUB_CATEGORY_LABELS } from '@/features/clubs/mock-clubs-data'
import { clubKeys, useClubs } from '@/features/clubs/club-query'
import { isApiMode } from '@/lib/api-client'
import { getApiUsers, saveApiClubLeader } from './admin-api-service'

export function AdminClubsPage() {
  const { user } = useAuth()
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const isAdmin = user?.roles.includes('ADMIN') ?? false
  const [query, setQuery] = useState('')
  const [savingClubId, setSavingClubId] = useState('')
  const clubsQuery = useClubs({ q: query, category: '', joinedOnly: false })
  const usersQuery = useQuery({
    queryKey: ['admin', 'users', 'club-leaders'],
    queryFn: getApiUsers,
    enabled: isApiMode() && isAdmin,
  })
  const clubs = clubsQuery.data ?? []
  const userOptions = [
    { value: '', label: 'Chưa gắn tài khoản' },
    ...(usersQuery.data ?? []).map((item) => ({
      value: item.id,
      label: `${item.full_name} · ${item.employee_id}`,
    })),
  ]

  async function assignLeader(clubId: string, userId: string) {
    setSavingClubId(clubId)
    try {
      await saveApiClubLeader(clubId, userId || null)
      await queryClient.invalidateQueries({ queryKey: clubKeys.all })
      toast('Đã cập nhật trưởng CLB. Người được gán cần đăng nhập lại.', {
        variant: 'success',
      })
    } catch (caught) {
      toast(caught instanceof Error ? caught.message : 'Không thể gán trưởng CLB.', {
        variant: 'error',
      })
    } finally {
      setSavingClubId('')
    }
  }
  return (
    <div className="space-y-5">
      <header className="flex flex-col justify-between gap-4 md:flex-row">
        <div>
          <h1 className="text-3xl font-bold text-navy">Quản lý câu lạc bộ</h1>
          <p className="mt-2 text-sm text-text-muted">
            Theo dõi thành viên, lịch sinh hoạt và trưởng câu lạc bộ.
          </p>
        </div>
        <Link
          to="/admin/approvals"
          className="self-start rounded-lg bg-primary px-5 py-3 text-sm font-bold text-white"
        >
          Xem đề xuất mới
        </Link>
      </header>
      <Card className="p-4">
        <label className="relative block max-w-md">
          <span className="sr-only">Tìm câu lạc bộ</span>
          <Search className="absolute left-3 top-3 size-5 text-text-muted" />
          <input
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            className="field-control pl-10"
            placeholder="Tìm câu lạc bộ…"
          />
        </label>
      </Card>
      <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
        {clubsQuery.isPending && <Card className="text-text-muted">Đang tải câu lạc bộ…</Card>}
        {clubs.map((club) => (
          <Card key={club.id} interactive className="p-5">
            <div className="flex items-start gap-4">
              <img src={club.imageUrl} alt="" className="size-16 rounded-xl object-cover" />
              <div className="min-w-0">
                <Badge variant="info">{CLUB_CATEGORY_LABELS[club.category]}</Badge>
                <h2 className="mt-2 font-bold text-navy">{club.name}</h2>
              </div>
            </div>
            <p className="mt-4 line-clamp-2 text-sm text-text-muted">{club.description}</p>
            <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg bg-background p-3 text-xs">
              <span>
                <Users className="mr-1 inline size-4" />
                <strong>{club.memberCount}</strong> thành viên
              </span>
              <span>
                <strong>Trưởng CLB:</strong> {club.leaderName}
              </span>
            </div>
            {isAdmin && isApiMode() && (
              <Select
                label="Tài khoản trưởng CLB"
                value={club.leaderUserId ?? ''}
                options={userOptions}
                disabled={savingClubId === club.id || usersQuery.isPending}
                onChange={(event) => void assignLeader(club.id, event.target.value)}
                className="mt-3"
              />
            )}
            <p className="mt-3 text-xs text-text-muted">
              {club.meetingSchedule} · {club.location}
            </p>
            <Link to={`/clubs/${club.id}`} className="mt-4 inline-flex font-bold text-primary">
              Xem hồ sơ CLB →
            </Link>
          </Card>
        ))}
      </div>
    </div>
  )
}
