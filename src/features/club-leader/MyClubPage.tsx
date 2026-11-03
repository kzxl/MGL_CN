import { useMemo, useState } from 'react'
import { CalendarPlus, ClipboardCheck, Pencil, Users } from 'lucide-react'
import { useSearchParams } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { CenteredSpinner } from '@/components/ui/CenteredSpinner'
import { ErrorState } from '@/components/ui/ErrorState'
import { Select } from '@/components/ui/Select'
import { formatFullDate, formatTimeRange } from '@/features/events/event-format'
import { currentMonthRange, toVietnamIso } from '@/features/admin/mhc/mhc-form-utils'
import type { LeaderSession } from './club-leader-types'
import { ClubLeaderAttendanceDialog } from './ClubLeaderAttendanceDialog'
import { ClubLeaderSessionDialog } from './ClubLeaderSessionDialog'
import { useMyClubMembers, useMyClubs, useMyClubSessions } from './club-leader-query'
import { isApiMode } from '@/lib/api-client'

function dateInput(iso: string) {
  return iso ? iso.slice(0, 10) : ''
}

export function MyClubPage() {
  const clubsQuery = useMyClubs()
  const clubs = useMemo(() => clubsQuery.data?.clubs ?? [], [clubsQuery.data])
  const hasActiveClubs = clubsQuery.data?.hasActiveClubs ?? false
  const [searchParams] = useSearchParams()
  const [selectedClubId, setSelectedClubId] = useState('')
  const requestedClubId = searchParams.get('club') ?? ''
  const clubId =
    selectedClubId || clubs.find((item) => item.id === requestedClubId)?.id || clubs[0]?.id || ''
  const club = clubs.find((item) => item.id === clubId)
  const range = currentMonthRange()
  const [from, setFrom] = useState(dateInput(range.from))
  const [to, setTo] = useState(dateInput(range.to))
  const sessionsQuery = useMyClubSessions(
    clubId,
    from ? toVietnamIso(`${from}T00:00`) : undefined,
    to ? toVietnamIso(`${to}T23:59:59`) : undefined,
  )
  const membersQuery = useMyClubMembers(clubId)
  const [sessionDialogOpen, setSessionDialogOpen] = useState(false)
  const [editing, setEditing] = useState<LeaderSession | null>(null)
  const [attendanceSession, setAttendanceSession] = useState<LeaderSession | null>(null)

  const clubOptions = useMemo(
    () => clubs.map((item) => ({ value: item.id, label: item.name })),
    [clubs],
  )

  if (!isApiMode()) {
    return (
      <Card className="p-6 text-sm text-text-muted">
        Quản lý CLB chỉ khả dụng khi ứng dụng kết nối API thật (`VITE_DATA_SOURCE=api`).
      </Card>
    )
  }
  if (clubsQuery.isPending) return <CenteredSpinner label="Đang tải câu lạc bộ…" />
  if (clubsQuery.isError)
    return (
      <ErrorState
        title="Không thể tải câu lạc bộ"
        description="Vui lòng thử tải lại trang."
        onRetry={() => void clubsQuery.refetch()}
      />
    )
  if (clubs.length === 0) {
    return (
      <Card className="p-6">
        <h1 className="font-heading text-2xl font-bold text-navy">
          {hasActiveClubs ? 'CLB của tôi' : 'Chưa có câu lạc bộ hoạt động'}
        </h1>
        <p className="mt-2 text-sm text-text-muted">
          {hasActiveClubs
            ? 'Bạn chưa được phân công CLB. Vui lòng liên hệ quản trị viên để được gán CLB phụ trách.'
            : 'Hệ thống chưa có CLB nào đang hoạt động.'}
        </p>
      </Card>
    )
  }

  const sessions = sessionsQuery.data ?? []
  const members = membersQuery.data ?? []

  return (
    <div className="space-y-6">
      <header className="flex flex-col justify-between gap-4 lg:flex-row lg:items-start">
        <div>
          <Badge variant="primary">Quản lý CLB</Badge>
          <h1 className="mt-3 font-heading text-3xl font-bold text-navy">CLB của tôi</h1>
          <p className="mt-2 max-w-2xl text-sm text-text-muted">
            Theo dõi thành viên, tạo lịch sinh hoạt và điểm danh cho câu lạc bộ bạn phụ trách.
          </p>
        </div>
        {clubs.length > 1 && (
          <Select
            label="Câu lạc bộ"
            value={clubId}
            onChange={(event) => setSelectedClubId(event.target.value)}
            options={clubOptions}
            className="min-w-64"
          />
        )}
      </header>

      {club && (
        <Card className="p-5">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="font-heading text-2xl font-bold text-navy">{club.name}</h2>
              <p className="mt-1 text-sm text-text-muted">{club.description}</p>
              <div className="mt-3 flex flex-wrap gap-2">
                <Badge variant="info">{club.category}</Badge>
                <Badge variant="success">
                  <Users aria-hidden="true" className="mr-1 size-3" /> {club.memberCount} thành viên
                </Badge>
                {club.mhcEligible && <Badge variant="primary">Đủ điều kiện MHC</Badge>}
                <Badge variant="neutral">Trưởng CLB: {club.leaderName}</Badge>
              </div>
            </div>
            <Button
              onClick={() => {
                setEditing(null)
                setSessionDialogOpen(true)
              }}
            >
              <CalendarPlus aria-hidden="true" className="size-4" />
              Tạo lịch thi đấu
            </Button>
          </div>
        </Card>
      )}

      <Card className="p-4">
        <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <label className="block text-sm font-semibold text-text">
            Từ ngày
            <input
              type="date"
              value={from}
              onChange={(event) => setFrom(event.target.value)}
              className="field-control mt-1.5"
            />
          </label>
          <label className="block text-sm font-semibold text-text">
            Đến ngày
            <input
              type="date"
              value={to}
              onChange={(event) => setTo(event.target.value)}
              className="field-control mt-1.5"
            />
          </label>
          <div className="flex items-end">
            <Badge variant="info">{sessions.length} buổi tập</Badge>
          </div>
        </div>
      </Card>

      <Card flush className="overflow-hidden">
        <div className="border-b border-border p-4">
          <h2 className="font-heading text-lg font-bold text-navy">Lịch sinh hoạt CLB</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-background text-xs uppercase text-text-muted">
              <tr>
                <th className="p-3">Buổi tập</th>
                <th className="p-3">Thời gian</th>
                <th className="p-3">Địa điểm</th>
                <th className="p-3">MHC</th>
                <th className="p-3">Trạng thái</th>
                <th className="p-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {sessionsQuery.isPending && (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-text-muted">
                    Đang tải lịch sinh hoạt…
                  </td>
                </tr>
              )}
              {sessionsQuery.isError && (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-error">
                    Không tải được lịch sinh hoạt.
                  </td>
                </tr>
              )}
              {!sessionsQuery.isPending && !sessionsQuery.isError && sessions.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-text-muted">
                    Chưa có buổi tập trong khoảng thời gian này.
                  </td>
                </tr>
              )}
              {sessions.map((session) => (
                <tr key={session.id} className="border-t border-border align-top">
                  <td className="max-w-64 p-3">
                    <p className="font-bold text-navy">{session.title}</p>
                    {session.topic && <p className="text-xs text-text-muted">{session.topic}</p>}
                    {session.coach && (
                      <p className="text-xs text-text-muted">HLV: {session.coach}</p>
                    )}
                  </td>
                  <td className="whitespace-nowrap p-3 text-xs text-text-muted">
                    <p>{formatFullDate(session.startsAt)}</p>
                    <p>{formatTimeRange(session.startsAt, session.endsAt)}</p>
                  </td>
                  <td className="p-3 text-xs text-text-muted">{session.location}</td>
                  <td className="p-3">
                    <Badge variant={session.mhcRequired ? 'primary' : 'neutral'}>
                      {session.mhcRequired ? 'Bắt buộc' : 'Tự nguyện'}
                    </Badge>
                  </td>
                  <td className="p-3">
                    <Badge
                      variant={
                        session.status === 'CANCELLED'
                          ? 'error'
                          : session.status === 'COMPLETED'
                            ? 'neutral'
                            : 'success'
                      }
                    >
                      {session.status === 'CANCELLED'
                        ? 'Đã hủy'
                        : session.status === 'COMPLETED'
                          ? 'Đã kết thúc'
                          : 'Sắp diễn ra'}
                    </Badge>
                  </td>
                  <td className="p-3">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        onClick={() => setAttendanceSession(session)}
                      >
                        <ClipboardCheck aria-hidden="true" className="size-4" />
                        Điểm danh
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        onClick={() => {
                          setEditing(session)
                          setSessionDialogOpen(true)
                        }}
                      >
                        <Pencil aria-hidden="true" className="size-4" />
                        Sửa
                      </Button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Card flush className="overflow-hidden">
        <div className="border-b border-border p-4">
          <h2 className="font-heading text-lg font-bold text-navy">Thành viên CLB</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full min-w-[700px] text-left text-sm">
            <thead className="bg-background text-xs uppercase text-text-muted">
              <tr>
                <th className="p-3">Thành viên</th>
                <th className="p-3">Phòng ban</th>
                <th className="p-3">Nguồn</th>
              </tr>
            </thead>
            <tbody>
              {membersQuery.isPending && (
                <tr>
                  <td colSpan={3} className="p-6 text-center text-text-muted">
                    Đang tải thành viên…
                  </td>
                </tr>
              )}
              {membersQuery.isError && (
                <tr>
                  <td colSpan={3} className="p-6 text-center text-error">
                    Không tải được thành viên CLB.
                  </td>
                </tr>
              )}
              {!membersQuery.isPending && !membersQuery.isError && members.length === 0 && (
                <tr>
                  <td colSpan={3} className="p-6 text-center text-text-muted">
                    CLB chưa có thành viên.
                  </td>
                </tr>
              )}
              {members.map((member) => (
                <tr key={`${member.userId}-${member.source}`} className="border-t border-border">
                  <td className="p-3">
                    <p className="font-semibold text-navy">{member.name}</p>
                    <p className="text-xs text-text-muted">{member.employeeId}</p>
                  </td>
                  <td className="p-3 text-xs text-text-muted">
                    {member.department} · {member.company}
                  </td>
                  <td className="p-3">
                    <Badge variant={member.source === 'MHC' ? 'primary' : 'info'}>
                      {member.source === 'MHC' ? 'Hội MHC' : 'Thành viên CLB'}
                    </Badge>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {sessionDialogOpen && (
        <ClubLeaderSessionDialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setSessionDialogOpen(false)
              setEditing(null)
            }
          }}
          clubId={clubId}
          session={editing}
        />
      )}
      {attendanceSession && (
        <ClubLeaderAttendanceDialog
          open
          onOpenChange={(open) => {
            if (!open) setAttendanceSession(null)
          }}
          clubId={clubId}
          session={attendanceSession}
        />
      )}
    </div>
  )
}
