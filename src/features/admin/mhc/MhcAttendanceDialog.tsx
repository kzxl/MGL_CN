import { useMemo, useState } from 'react'
import { QrCode, UserCheck } from 'lucide-react'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent } from '@/components/ui/Dialog'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/toast-context'
import { useAuth } from '@/features/auth/AuthContext'
import { MHC_ATTENDANCE_LABELS, type MhcAttendanceStatus } from '@/features/mhc/mhc-types'
import { useAdminMhcSessionAttendance, useMarkMhcAttendance } from './mhc-admin-query'

interface MhcAttendanceDialogProps {
  sessionId: string | null
  sessionTitle: string
  open: boolean
  onOpenChange: (open: boolean) => void
}

type Draft = { status: MhcAttendanceStatus | ''; reason: string }

const STATUS_OPTIONS = [
  { value: '', label: 'Chưa điểm danh' },
  { value: 'PRESENT', label: 'Có mặt' },
  { value: 'ABSENT', label: 'Vắng' },
  { value: 'EXCUSED', label: 'Vắng có phép' },
]

export function MhcAttendanceDialog({
  sessionId,
  sessionTitle,
  open,
  onOpenChange,
}: MhcAttendanceDialogProps) {
  const { toast } = useToast()
  const { user } = useAuth()
  const canViewSensitive = user?.roles.includes('MHC_MANAGER') ?? false
  const detail = useAdminMhcSessionAttendance(sessionId)
  const mark = useMarkMhcAttendance(sessionId ?? '')
  const [employeeId, setEmployeeId] = useState('')
  const [overrides, setOverrides] = useState<Record<string, Draft>>({})
  const [error, setError] = useState('')

  const baseDrafts = useMemo<Record<string, Draft>>(
    () =>
      Object.fromEntries(
        (detail.data?.data ?? []).map((member) => [
          member.userId,
          { status: member.status ?? '', reason: member.reason ?? '' },
        ]),
      ),
    [detail.data],
  )

  async function save(employeeCode: string, draft: Draft) {
    if (!draft.status) return
    setError('')
    try {
      await mark.mutateAsync({
        employeeId: employeeCode,
        status: draft.status,
        // Chỉ người có quyền MHC_MANAGER mới được gửi lý do sức khỏe.
        ...(canViewSensitive && draft.reason ? { reason: draft.reason } : {}),
      })
      toast(`Đã điểm danh ${MHC_ATTENDANCE_LABELS[draft.status]}.`, { variant: 'success' })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Không thể điểm danh.')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Điểm danh buổi tập"
        description={sessionTitle || 'Chọn trạng thái cho từng hội viên'}
        className="max-w-3xl"
      >
        <div className="space-y-4">
          <div className="rounded-lg border border-border bg-background p-4">
            <p className="flex items-center gap-2 text-sm font-bold text-navy">
              <QrCode aria-hidden="true" className="size-4 text-primary" />
              Quét / nhập mã nhân viên
            </p>
            <div className="mt-2 flex flex-col gap-2 sm:flex-row">
              <input
                value={employeeId}
                onChange={(event) => setEmployeeId(event.target.value)}
                className="field-control"
                placeholder="MLG00033"
                aria-label="Mã nhân viên cần điểm danh"
              />
              <Button
                type="button"
                loading={mark.isPending}
                disabled={!employeeId.trim()}
                onClick={() => {
                  if (!employeeId.trim()) return
                  void save(employeeId.trim(), { status: 'PRESENT', reason: '' })
                  setEmployeeId('')
                }}
              >
                <UserCheck aria-hidden="true" className="size-4" />
                Có mặt
              </Button>
            </div>
          </div>

          {detail.isPending && <p className="text-sm text-text-muted">Đang tải danh sách…</p>}
          {detail.isError && (
            <p role="alert" className="rounded-lg bg-error/5 p-3 text-sm text-error">
              Không tải được danh sách điểm danh.
            </p>
          )}
          {error && (
            <p role="alert" className="rounded-lg bg-error/5 p-3 text-sm text-error">
              {error}
            </p>
          )}

          <div className="space-y-2">
            {detail.data?.data.length === 0 && (
              <p className="rounded-lg bg-background p-4 text-sm text-text-muted">
                Chưa có hội viên MHC nào được phân vào CLB này. Bạn vẫn có thể nhập mã nhân viên ở
                trên để điểm danh.
              </p>
            )}
            {detail.data?.data.map((member) => {
              const draft = overrides[member.userId] ??
                baseDrafts[member.userId] ?? { status: member.status ?? '', reason: '' }
              return (
                <div key={member.userId} className="rounded-lg border border-border bg-surface p-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <div>
                      <p className="text-sm font-bold text-navy">{member.name}</p>
                      <p className="text-xs text-text-muted">
                        {member.employeeId} · {member.department}
                      </p>
                    </div>
                    {member.status && (
                      <Badge
                        variant={
                          member.status === 'PRESENT'
                            ? 'success'
                            : member.status === 'EXCUSED'
                              ? 'info'
                              : 'error'
                        }
                      >
                        {MHC_ATTENDANCE_LABELS[member.status]}
                      </Badge>
                    )}
                  </div>
                  <div className="mt-2 flex flex-col gap-2 sm:flex-row sm:items-end">
                    <Select
                      label="Trạng thái"
                      value={draft.status}
                      options={STATUS_OPTIONS}
                      onChange={(event) =>
                        setOverrides((current) => ({
                          ...current,
                          [member.userId]: {
                            ...draft,
                            status: event.target.value as MhcAttendanceStatus | '',
                          },
                        }))
                      }
                      className="sm:w-44"
                    />
                    {canViewSensitive && draft.status !== 'PRESENT' && draft.status !== '' && (
                      <label className="block flex-1 text-sm font-semibold text-text">
                        Lý do
                        <input
                          value={draft.reason}
                          onChange={(event) =>
                            setOverrides((current) => ({
                              ...current,
                              [member.userId]: { ...draft, reason: event.target.value },
                            }))
                          }
                          className="field-control mt-1.5"
                          placeholder="Bận công tác, khám bệnh…"
                        />
                      </label>
                    )}
                    <Button
                      type="button"
                      size="sm"
                      loading={mark.isPending}
                      disabled={!draft.status}
                      onClick={() => void save(member.employeeId, draft)}
                    >
                      Lưu
                    </Button>
                  </div>
                </div>
              )
            })}
          </div>
        </div>
      </DialogContent>
    </Dialog>
  )
}
