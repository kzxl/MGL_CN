import { useState } from 'react'
import { ClipboardCheck, Pencil, Plus, Trash2 } from 'lucide-react'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { useToast } from '@/components/ui/toast-context'
import { formatFullDate, formatTimeRange } from '@/features/events/event-format'
import { MHC_SESSION_STATUS_LABELS, type AdminMhcMeeting } from '@/features/mhc/mhc-types'
import { useAdminMhcMeetings, useDeleteMhcMeeting } from './mhc-admin-query'
import { currentMonthRange, toVietnamIso } from './mhc-form-utils'
import { MhcMeetingAttendanceDialog } from './MhcMeetingAttendanceDialog'
import { MhcMeetingDialog } from './MhcMeetingDialog'

function dateInput(iso: string) {
  return iso ? iso.slice(0, 10) : ''
}

export function MhcMeetingsTab() {
  const { toast } = useToast()
  const range = currentMonthRange()
  const [from, setFrom] = useState(dateInput(range.from))
  const [to, setTo] = useState(dateInput(range.to))
  const [dialogOpen, setDialogOpen] = useState(false)
  const [editing, setEditing] = useState<AdminMhcMeeting | null>(null)
  const [attendanceMeeting, setAttendanceMeeting] = useState<AdminMhcMeeting | null>(null)
  const remove = useDeleteMhcMeeting()
  const meetings = useAdminMhcMeetings({
    from: from ? toVietnamIso(`${from}T00:00`) : '',
    to: to ? toVietnamIso(`${to}T23:59:59`) : '',
  })
  const data = meetings.data ?? []

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-bold text-navy">Họp Hội MHC</h2>
          <p className="mt-1 text-sm text-text-muted">
            Tạo buổi họp riêng của Hội MHC và điểm danh hội viên.
          </p>
        </div>
        <Button
          size="sm"
          onClick={() => {
            setEditing(null)
            setDialogOpen(true)
          }}
        >
          <Plus aria-hidden="true" className="size-4" /> Thêm buổi họp
        </Button>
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
          <div className="flex items-end">
            <Badge variant="info">{data.length} buổi họp</Badge>
          </div>
        </div>
      </Card>

      <Card flush className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-background text-xs uppercase text-text-muted">
              <tr>
                <th className="p-3">Buổi họp</th>
                <th className="p-3">Thời gian</th>
                <th className="p-3">Địa điểm</th>
                <th className="p-3">Điểm danh</th>
                <th className="p-3">Trạng thái</th>
                <th className="p-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {meetings.isPending && (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-text-muted">
                    Đang tải danh sách buổi họp…
                  </td>
                </tr>
              )}
              {meetings.isError && (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-error">
                    Không tải được danh sách buổi họp.
                  </td>
                </tr>
              )}
              {!meetings.isPending && !meetings.isError && data.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-text-muted">
                    Không có buổi họp trong khoảng thời gian này.
                  </td>
                </tr>
              )}
              {data.map((meeting) => (
                <tr key={meeting.id} className="border-t border-border align-top">
                  <td className="max-w-72 p-3">
                    <p className="font-bold text-navy">{meeting.title}</p>
                    {meeting.notes && <p className="text-xs text-text-muted">{meeting.notes}</p>}
                  </td>
                  <td className="whitespace-nowrap p-3 text-xs text-text-muted">
                    <p>{formatFullDate(meeting.startsAt)}</p>
                    <p>{formatTimeRange(meeting.startsAt, meeting.endsAt)}</p>
                  </td>
                  <td className="p-3 text-xs text-text-muted">{meeting.location}</td>
                  <td className="p-3 text-xs">
                    <span className="font-semibold text-teal">
                      {meeting.presentCount}/{meeting.totalMembers} có mặt
                    </span>
                    <p className="text-text-muted">
                      {meeting.absentCount} vắng · {meeting.excusedCount} có phép
                    </p>
                  </td>
                  <td className="p-3">
                    <Badge
                      variant={
                        meeting.status === 'CANCELLED'
                          ? 'error'
                          : meeting.status === 'COMPLETED'
                            ? 'neutral'
                            : 'success'
                      }
                    >
                      {MHC_SESSION_STATUS_LABELS[meeting.status]}
                    </Badge>
                  </td>
                  <td className="p-3">
                    <div className="flex justify-end gap-1">
                      <Button
                        variant="secondary"
                        size="sm"
                        aria-label={`Điểm danh ${meeting.title}`}
                        onClick={() => setAttendanceMeeting(meeting)}
                      >
                        <ClipboardCheck aria-hidden="true" className="size-4" />
                        Điểm danh
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Sửa ${meeting.title}`}
                        onClick={() => {
                          setEditing(meeting)
                          setDialogOpen(true)
                        }}
                      >
                        <Pencil aria-hidden="true" className="size-4" />
                        Sửa
                      </Button>
                      <Button
                        variant="ghost"
                        size="sm"
                        aria-label={`Xóa ${meeting.title}`}
                        loading={remove.isPending && remove.variables === meeting.id}
                        onClick={() => {
                          if (!window.confirm(`Xóa buổi họp "${meeting.title}"?`)) return
                          remove.mutate(meeting.id, {
                            onSuccess: () =>
                              toast('Đã xóa buổi họp Hội MHC.', { variant: 'success' }),
                            onError: (caught) =>
                              toast(
                                caught instanceof Error
                                  ? caught.message
                                  : 'Không thể xóa buổi họp.',
                                { variant: 'error' },
                              ),
                          })
                        }}
                      >
                        <Trash2 aria-hidden="true" className="size-4" />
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
        <MhcMeetingDialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setDialogOpen(false)
              setEditing(null)
            }
          }}
          meeting={editing}
        />
      )}
      {attendanceMeeting && (
        <MhcMeetingAttendanceDialog
          open
          onOpenChange={(open) => {
            if (!open) setAttendanceMeeting(null)
          }}
          meetingId={attendanceMeeting.id}
          meetingTitle={attendanceMeeting.title}
        />
      )}
    </div>
  )
}
