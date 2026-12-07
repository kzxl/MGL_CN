import { useState } from 'react'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { formatFullDate } from '@/features/events/event-format'
import { useAdminMhcTrainingLogs } from './mhc-admin-query'
import { currentMonthRange } from './mhc-form-utils'

function dateInput(iso: string) {
  return iso ? iso.slice(0, 10) : ''
}

export function MhcTrainingLogsTab() {
  const range = currentMonthRange()
  const [from, setFrom] = useState(dateInput(range.from))
  const [to, setTo] = useState(dateInput(range.to))
  const [q, setQ] = useState('')
  const logs = useAdminMhcTrainingLogs({ from, to })
  const query = q.trim().toLocaleLowerCase('vi')
  const data = (logs.data ?? []).filter(
    (log) =>
      !query ||
      `${log.fullName} ${log.employeeId} ${log.activity} ${log.department}`
        .toLocaleLowerCase('vi')
        .includes(query),
  )

  return (
    <div className="space-y-4">
      <div>
        <h2 className="font-heading text-xl font-bold text-navy">Tập ngoài CLB</h2>
        <p className="mt-1 text-sm text-text-muted">
          Các buổi hội viên tự ghi nhận ngoài lịch CLB (tập tại nhà, chạy bộ, yoga…).
        </p>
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
          <label className="block text-sm font-semibold text-text sm:col-span-2">
            Tìm kiếm
            <input
              value={q}
              onChange={(event) => setQ(event.target.value)}
              className="field-control mt-1.5"
              placeholder="Tên, mã nhân viên, hoạt động…"
            />
          </label>
        </div>
        <div className="mt-3">
          <Badge variant="info">{data.length} buổi tập</Badge>
        </div>
      </Card>

      <Card flush className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[900px] text-left text-sm">
            <thead className="bg-background text-xs uppercase text-text-muted">
              <tr>
                <th className="p-3">Nhân viên</th>
                <th className="p-3">Ngày</th>
                <th className="p-3">Hoạt động</th>
                <th className="p-3">Thời lượng</th>
                <th className="p-3">Địa điểm</th>
                <th className="p-3">Ghi chú</th>
              </tr>
            </thead>
            <tbody>
              {logs.isPending && (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-text-muted">
                    Đang tải nhật ký tập ngoài CLB…
                  </td>
                </tr>
              )}
              {logs.isError && (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-error">
                    Không tải được nhật ký tập ngoài CLB.
                  </td>
                </tr>
              )}
              {!logs.isPending && !logs.isError && data.length === 0 && (
                <tr>
                  <td colSpan={6} className="p-6 text-center text-text-muted">
                    Không có buổi tập nào trong khoảng thời gian này.
                  </td>
                </tr>
              )}
              {data.map((log) => (
                <tr key={log.id} className="border-t border-border align-top">
                  <td className="p-3">
                    <p className="font-semibold text-navy">{log.fullName}</p>
                    <p className="text-xs text-text-muted">
                      {log.employeeId} · {log.department}
                    </p>
                  </td>
                  <td className="whitespace-nowrap p-3 text-xs text-text-muted">
                    {formatFullDate(`${log.trainingDate}T00:00:00+07:00`)}
                  </td>
                  <td className="p-3 text-xs text-navy">{log.activity}</td>
                  <td className="p-3 text-xs text-text-muted">{log.durationMinutes} phút</td>
                  <td className="p-3 text-xs text-text-muted">{log.location ?? '—'}</td>
                  <td className="max-w-64 p-3 text-xs text-text-muted">{log.notes ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
