import { useState } from 'react'
import { ClipboardCheck, Pencil, Plus } from 'lucide-react'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { useClubs } from '@/features/clubs/club-query'
import { formatFullDate, formatTimeRange } from '@/features/events/event-format'
import { MHC_SESSION_STATUS_LABELS, type AdminMhcSession } from '@/features/mhc/mhc-types'
import { useAdminMhcSessions } from './mhc-admin-query'
import { currentMonthRange, toVietnamIso } from './mhc-form-utils'
import { MhcAttendanceDialog } from './MhcAttendanceDialog'
import { MhcSessionDialog } from './MhcSessionDialog'

function dateInput(iso: string) {
  return iso ? iso.slice(0, 10) : ''
}

export function MhcSessionsTab() {
  const range = currentMonthRange()
  const [from, setFrom] = useState(dateInput(range.from))
  const [to, setTo] = useState(dateInput(range.to))
  const [clubId, setClubId] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<AdminMhcSession | null>(null)
  const [attendanceSession, setAttendanceSession] = useState<AdminMhcSession | null>(null)
  const clubs = useClubs({ q: '', category: '', joinedOnly: false })
  const sessions = useAdminMhcSessions({
    from: from ? toVietnamIso(`${from}T00:00`) : '',
    to: to ? toVietnamIso(`${to}T23:59:59`) : '',
    clubId,
  })
  const data = sessions.data ?? []
  const clubOptions = (clubs.data ?? []).map((club) => ({
    value: club.id,
    label: club.name,
  }))

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-bold text-navy">Lịch rèn luyện MHC</h2>
          <p className="mt-1 text-sm text-text-muted">
            Tạo buổi tập cho CLB, gắn cờ bắt buộc và điểm danh hội viên.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setEditing(null)
            setDialogOpen(true)
          }}
        >
          <Plus aria-hidden="true" className="size-4" /> Thêm buổi tập
        </Button>
      </div>

      <Card className="p-4 space-y-3">
        <div className="flex flex-wrap items-center gap-1.5 text-xs">
          <span className="font-semibold text-text-muted mr-1">Khoảng ngày nhanh:</span>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => {
              const now = new Date()
              const dStr = now.toISOString().slice(0, 10)
              setFrom(dStr)
              setTo(dStr)
            }}
          >
            Hôm nay
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => {
              const now = new Date()
              const prev = new Date(now.getTime() - 7 * 86400000)
              setFrom(prev.toISOString().slice(0, 10))
              setTo(now.toISOString().slice(0, 10))
            }}
          >
            7 ngày qua
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => {
              const range = currentMonthRange()
              setFrom(dateInput(range.from))
              setTo(dateInput(range.to))
            }}
          >
            Tháng này
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs"
            onClick={() => {
              const now = new Date()
              const q = Math.floor(now.getMonth() / 3)
              const qStart = new Date(now.getFullYear(), q * 3, 1)
              const qEnd = new Date(now.getFullYear(), (q + 1) * 3, 0)
              setFrom(qStart.toISOString().slice(0, 10))
              setTo(qEnd.toISOString().slice(0, 10))
            }}
          >
            Quý này
          </Button>
          <Button
            type="button"
            variant="ghost"
            size="sm"
            className="h-7 px-2 text-xs text-text-muted"
            onClick={() => {
              setFrom('')
              setTo('')
            }}
          >
            Xóa lọc
          </Button>
        </div>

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
          <Select
            label="Câu lạc bộ"
            value={clubId}
            onChange={(event) => setClubId(event.target.value)}
            options={[{ value: '', label: 'Tất cả CLB' }, ...clubOptions]}
          />
          <div className="flex items-end">
            <Badge variant="info">{data.length} buổi tập</Badge>
          </div>
        </div>
      </Card>

      <Card flush className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1000px] text-left text-sm">
            <thead className="bg-background text-xs uppercase text-text-muted">
              <tr>
                <th className="p-3">Buổi tập</th>
                <th className="p-3">CLB</th>
                <th className="p-3">Thời gian</th>
                <th className="p-3">Địa điểm</th>
                <th className="p-3">MHC</th>
                <th className="p-3">Điểm danh</th>
                <th className="p-3">Trạng thái</th>
                <th className="p-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {sessions.isPending && (
                <tr>
                  <td colSpan={8} className="p-6 text-center text-text-muted">
                    Đang tải lịch rèn luyện…
                  </td>
                </tr>
              )}
              {sessions.isError && (
                <tr>
                  <td colSpan={8} className="p-6 text-center text-error">
                    Không tải được lịch rèn luyện.
                  </td>
                </tr>
              )}
              {!sessions.isPending && !sessions.isError && data.length === 0 && (
                <tr>
                  <td colSpan={8} className="p-6 text-center text-text-muted">
                    Không có buổi tập trong khoảng thời gian này.
                  </td>
                </tr>
              )}
              {data.map((session) => (
                <tr key={session.id} className="border-t border-border align-top">
                  <td className="max-w-64 p-3">
                    <p className="font-bold text-navy">{session.title}</p>
                    <p className="text-xs text-text-muted">{session.topic ?? '—'}</p>
                    {session.coach && (
                      <p className="text-xs text-text-muted">HLV: {session.coach}</p>
                    )}
                  </td>
                  <td className="p-3 text-xs text-navy">{session.clubName}</td>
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
                  <td className="p-3 text-xs">
                    <span className="font-semibold text-teal">{session.counts.present} có mặt</span>
                    <p className="text-text-muted">
                      {session.counts.absent} vắng · {session.counts.excused} có phép
                    </p>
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
                      {MHC_SESSION_STATUS_LABELS[session.status]}
                    </Badge>
                  </td>
                  <td className="p-3">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        aria-label={`Điểm danh ${session.title}`}
                        onClick={() => setAttendanceSession(session)}
                      >
                        <ClipboardCheck aria-hidden="true" className="size-4" />
                        Điểm danh
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Sửa ${session.title}`}
                        onClick={() => {
                          setEditing(session)
                          setDialogOpen(true)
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

      {dialogOpen && (
        <MhcSessionDialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setDialogOpen(false)
              setEditing(null)
            }
          }}
          session={editing}
        />
      )}
      {attendanceSession && (
        <MhcAttendanceDialog
          open
          onOpenChange={(open) => {
            if (!open) setAttendanceSession(null)
          }}
          sessionId={attendanceSession.id}
          sessionTitle={attendanceSession.title}
        />
      )}
    </div>
  )
}
