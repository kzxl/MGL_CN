import { useState } from 'react'
import { CalendarDays, Pencil } from 'lucide-react'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Dialog, DialogContent } from '@/components/ui/Dialog'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/toast-context'
import { formatFullDate } from '@/features/events/event-format'
import {
  MHC_ATTENDANCE_LABELS,
  type AdminMhcAbsence,
  type MhcAttendanceStatus,
} from '@/features/mhc/mhc-types'
import { useAdminMhcAbsences, useUpdateMhcAttendance } from './mhc-admin-query'
import { currentMonthRange, toVietnamIso } from './mhc-form-utils'

function dateInput(iso: string) {
  return iso ? iso.slice(0, 10) : ''
}

export function MhcAbsencesTab({ canViewSensitive }: { canViewSensitive: boolean }) {
  const { toast } = useToast()
  const range = currentMonthRange()
  const [from, setFrom] = useState(dateInput(range.from))
  const [to, setTo] = useState(dateInput(range.to))
  const [status, setStatus] = useState('')
  const [editing, setEditing] = useState<AdminMhcAbsence | null>(null)
  const [editStatus, setEditStatus] = useState<MhcAttendanceStatus>('EXCUSED')
  const [editReason, setEditReason] = useState('')
  const [error, setError] = useState('')
  const absences = useAdminMhcAbsences({
    from: from ? toVietnamIso(`${from}T00:00`) : '',
    to: to ? toVietnamIso(`${to}T23:59:59`) : '',
    status,
  })
  const update = useUpdateMhcAttendance()
  const data = absences.data ?? []

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-heading text-xl font-bold text-navy">Vắng họp MHC</h2>
        <p className="mt-1 text-sm text-text-muted">
          Theo dõi các buổi vắng và vắng có phép, bổ sung lý do khi cần.
        </p>
      </div>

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
          <Select
            label="Trạng thái"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            options={[
              { value: '', label: 'Tất cả' },
              { value: 'ABSENT', label: 'Vắng' },
              { value: 'EXCUSED', label: 'Vắng có phép' },
            ]}
          />
          <div className="flex items-end">
            <Badge variant="info">{data.length} lượt vắng</Badge>
          </div>
        </div>
      </Card>

      <Card flush className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-background text-xs uppercase text-text-muted">
              <tr>
                <th className="p-3">Nhân viên</th>
                <th className="p-3">Phòng ban / Công ty</th>
                <th className="p-3">Buổi tập</th>
                <th className="p-3">Ngày</th>
                <th className="p-3">Trạng thái</th>
                <th className="p-3">Lý do</th>
                <th className="p-3">Người ghi nhận</th>
                <th className="p-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {absences.isPending && (
                <tr>
                  <td colSpan={8} className="p-6 text-center text-text-muted">
                    Đang tải danh sách vắng…
                  </td>
                </tr>
              )}
              {absences.isError && (
                <tr>
                  <td colSpan={8} className="p-6 text-center text-error">
                    Không tải được danh sách vắng.
                  </td>
                </tr>
              )}
              {!absences.isPending && !absences.isError && data.length === 0 && (
                <tr>
                  <td colSpan={8} className="p-6 text-center text-text-muted">
                    Không có dữ liệu vắng trong khoảng thời gian này.
                  </td>
                </tr>
              )}
              {data.map((row) => (
                <tr key={row.id} className="border-t border-border align-top">
                  <td className="p-3">
                    <p className="font-bold text-navy">{row.name}</p>
                    <p className="text-xs text-text-muted">{row.employeeId}</p>
                  </td>
                  <td className="p-3 text-xs">
                    <p className="text-navy">{row.department}</p>
                    <p className="text-text-muted">{row.company}</p>
                  </td>
                  <td className="max-w-56 p-3 text-xs">
                    <Badge variant={row.kind === 'MEETING' ? 'info' : 'neutral'}>
                      {row.kind === 'MEETING' ? 'Họp Hội MHC' : 'Buổi tập CLB'}
                    </Badge>
                    <p className="mt-1 font-semibold text-navy">{row.sessionTitle}</p>
                    <p className="text-text-muted">{row.clubName}</p>
                  </td>
                  <td className="whitespace-nowrap p-3 text-xs text-text-muted">
                    <span className="flex items-center gap-1">
                      <CalendarDays className="size-3.5" /> {formatFullDate(row.startsAt)}
                    </span>
                  </td>
                  <td className="p-3">
                    <Badge variant={row.status === 'ABSENT' ? 'error' : 'info'}>
                      {MHC_ATTENDANCE_LABELS[row.status]}
                    </Badge>
                  </td>
                  <td className="max-w-56 p-3 text-xs text-text-muted">
                    {canViewSensitive ? (row.reason ?? '—') : 'Đã ẩn lý do'}
                  </td>
                  <td className="p-3 text-xs text-text-muted">{row.recordedBy ?? '—'}</td>
                  <td className="p-3 text-right">
                    {row.kind === 'SESSION' && (
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Sửa điểm danh ${row.name}`}
                        onClick={() => {
                          setEditing(row)
                          setEditStatus(row.status)
                          setEditReason(canViewSensitive ? (row.reason ?? '') : '')
                          setError('')
                        }}
                      >
                        <Pencil aria-hidden="true" className="size-4" />
                        Sửa
                      </Button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      <Dialog
        open={Boolean(editing)}
        onOpenChange={(open) => {
          if (!open) setEditing(null)
        }}
      >
        <DialogContent
          title="Cập nhật điểm danh"
          description={editing ? `${editing.name} · ${editing.sessionTitle}` : undefined}
        >
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              if (!editing) return
              update.mutate(
                {
                  attendanceId: editing.id,
                  status: editStatus,
                  // Gửi cả chuỗi rỗng khi có quyền để cho phép xóa lý do đã lưu.
                  ...(canViewSensitive ? { reason: editReason } : {}),
                },
                {
                  onSuccess: () => {
                    toast('Đã cập nhật điểm danh.', { variant: 'success' })
                    setEditing(null)
                  },
                  onError: (caught) => {
                    setError(
                      caught instanceof Error ? caught.message : 'Không thể cập nhật điểm danh.',
                    )
                  },
                },
              )
            }}
          >
            <Select
              label="Trạng thái"
              value={editStatus}
              onChange={(event) => setEditStatus(event.target.value as MhcAttendanceStatus)}
              options={[
                { value: 'PRESENT', label: 'Có mặt' },
                { value: 'ABSENT', label: 'Vắng' },
                { value: 'EXCUSED', label: 'Vắng có phép' },
              ]}
            />
            {canViewSensitive && (
              <label className="block text-sm font-semibold text-text">
                Lý do
                <textarea
                  value={editReason}
                  onChange={(event) => setEditReason(event.target.value)}
                  rows={3}
                  className="field-control mt-1.5 resize-none"
                />
              </label>
            )}
            {error && (
              <p role="alert" className="rounded-lg bg-error/5 p-3 text-sm text-error">
                {error}
              </p>
            )}
            <div className="flex justify-end gap-2">
              <Button type="button" variant="secondary" onClick={() => setEditing(null)}>
                Hủy
              </Button>
              <Button type="submit" loading={update.isPending}>
                Lưu thay đổi
              </Button>
            </div>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}
