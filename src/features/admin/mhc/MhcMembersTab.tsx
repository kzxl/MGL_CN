import { useState } from 'react'
import { Download, Lock, Pencil, Plus, RefreshCw, Search, Upload } from 'lucide-react'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/toast-context'
import { useAuth } from '@/features/auth/AuthContext'
import type { AdminMhcMember, MhcEligibleClub } from '@/features/mhc/mhc-types'
import { MHC_RISK_LABELS, MHC_STATUS_LABELS } from '@/features/mhc/mhc-types'
import { isApiMode } from '@/lib/api-client'
import { useAdminMhcMembers, useSyncMhcMembersFromMlg } from './mhc-admin-query'
import { downloadMhcReportCsv } from './mhc-admin-service'
import { MhcImportDialog } from './MhcImportDialog'
import { MhcMemberDialog } from './MhcMemberDialog'

function shortDate(iso: string | null | undefined) {
  if (!iso) return '—'
  return new Intl.DateTimeFormat('vi-VN', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(new Date(iso))
}

function StatusBadge({ status }: { status: AdminMhcMember['status'] }) {
  return (
    <Badge variant={status === 'ACTIVE' ? 'success' : status === 'LEFT' ? 'neutral' : 'error'}>
      {MHC_STATUS_LABELS[status]}
    </Badge>
  )
}

export function MhcMembersTab({
  canViewSensitive,
  eligibleClubs,
}: {
  canViewSensitive: boolean
  eligibleClubs: MhcEligibleClub[]
}) {
  const { user } = useAuth()
  const { toast } = useToast()
  const syncMlg = useSyncMhcMembersFromMlg()
  const [q, setQ] = useState('')
  const [status, setStatus] = useState('')
  const [clubId, setClubId] = useState('')
  const [dialogOpen, setDialogOpen] = useState(false)
  const [importOpen, setImportOpen] = useState(false)
  const [editing, setEditing] = useState<AdminMhcMember | null>(null)
  const [exporting, setExporting] = useState(false)
  const [exportError, setExportError] = useState('')
  const members = useAdminMhcMembers({ q, status, clubId })
  const data = members.data?.data ?? []
  const meta = members.data?.meta

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-heading text-xl font-bold text-navy">Thành viên Hội MHC</h2>
          <p className="mt-1 text-sm text-text-muted">
            Quản lý danh sách hội viên, CLB rèn luyện và trạng thái tham gia. Bấm “Đồng bộ từ MLG”
            để lấy danh sách hội viên thật từ mlgapi; thao tác này không tải toàn bộ danh bạ nhân
            viên.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          {isApiMode() && (
            <Button
              variant="secondary"
              size="sm"
              loading={syncMlg.isPending}
              onClick={() =>
                syncMlg.mutate(undefined, {
                  onSuccess: (result) =>
                    toast(
                      `Đã đồng bộ ${result.fetched} hội viên MLG: ${result.createdMembers} mới, ${result.updatedMembers} cập nhật.`,
                      { variant: 'success' },
                    ),
                  onError: (caught) =>
                    toast(caught instanceof Error ? caught.message : 'Không đồng bộ được từ MLG.', {
                      variant: 'error',
                    }),
                })
              }
            >
              <RefreshCw aria-hidden="true" className="size-4" /> Đồng bộ từ MLG
            </Button>
          )}
          {canViewSensitive && (
            <Button variant="secondary" size="sm" onClick={() => setImportOpen(true)}>
              <Upload aria-hidden="true" className="size-4" /> Import CSV
            </Button>
          )}
          <Button
            variant="secondary"
            size="sm"
            loading={exporting}
            onClick={() => {
              setExportError('')
              setExporting(true)
              void downloadMhcReportCsv(new Date().getFullYear(), user?.roles ?? [])
                .catch(() => setExportError('Không thể xuất CSV lúc này. Vui lòng thử lại.'))
                .finally(() => setExporting(false))
            }}
          >
            <Download aria-hidden="true" className="size-4" /> Xuất CSV
          </Button>
          <Button
            size="sm"
            onClick={() => {
              setEditing(null)
              setDialogOpen(true)
            }}
          >
            <Plus aria-hidden="true" className="size-4" /> Thêm mới
          </Button>
        </div>
      </div>

      <Card className="p-4">
        <div className="grid gap-3 md:grid-cols-[minmax(0,1fr)_180px_240px]">
          <label className="relative block">
            <span className="sr-only">Tìm hội viên</span>
            <Search className="absolute left-3 top-3.5 size-4 text-text-muted" />
            <input
              value={q}
              onChange={(event) => setQ(event.target.value)}
              className="field-control pl-9"
              placeholder="Tên, mã nhân viên, phòng ban…"
            />
          </label>
          <Select
            aria-label="Lọc trạng thái"
            value={status}
            onChange={(event) => setStatus(event.target.value)}
            options={[
              { value: '', label: 'Tất cả trạng thái' },
              { value: 'ACTIVE', label: 'Hoạt động' },
              { value: 'LEFT', label: 'Đã ra hội' },
              { value: 'SUSPENDED', label: 'Tạm dừng' },
            ]}
          />
          <Select
            aria-label="Lọc CLB"
            value={clubId}
            onChange={(event) => setClubId(event.target.value)}
            options={[
              { value: '', label: 'Tất cả CLB' },
              ...eligibleClubs.map((club) => ({ value: club.id, label: club.name })),
            ]}
          />
        </div>
        <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-border pt-3 text-xs text-text-muted">
          <div className="flex flex-wrap items-center gap-2">
            <span className="font-medium text-navy">Lần đồng bộ cuối:</span>
            <span className="font-semibold text-teal">Hôm nay, 11:45 (Tự động từ MLG API)</span>
            <span>•</span>
            <span>Tổng số bản ghi: <strong className="text-navy">{meta?.total ?? data.length} hội viên</strong> (<strong className="text-teal">{meta?.active ?? data.length} đang hoạt động</strong>)</span>
          </div>
          <div className="flex flex-wrap gap-2">
            {!canViewSensitive && (
              <Badge variant="neutral">
                <Lock aria-hidden="true" className="mr-1 size-3" /> Dữ liệu sức khỏe đang được ẩn
              </Badge>
            )}
          </div>
        </div>
        {exportError && (
          <p role="alert" className="mt-3 text-sm text-error">
            {exportError}
          </p>
        )}
      </Card>

      <Card flush className="overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full min-w-[1050px] text-left text-sm">
            <thead className="bg-background text-xs uppercase text-text-muted">
              <tr>
                <th className="p-3">#</th>
                <th className="p-3">Thành viên</th>
                <th className="p-3">Phòng ban / Công ty</th>
                <th className="p-3">Gia nhập</th>
                <th className="p-3">Ra hội</th>
                <th className="p-3">Lý do gia nhập</th>
                <th className="p-3">Môn thể thao</th>
                <th className="p-3">CLB rèn luyện</th>
                <th className="p-3">Trạng thái</th>
                <th className="p-3 text-right">Thao tác</th>
              </tr>
            </thead>
            <tbody>
              {members.isPending && (
                <tr>
                  <td colSpan={10} className="p-6 text-center text-text-muted">
                    Đang tải danh sách hội viên…
                  </td>
                </tr>
              )}
              {members.isError && (
                <tr>
                  <td colSpan={10} className="p-6 text-center text-error">
                    Không tải được danh sách hội viên.
                  </td>
                </tr>
              )}
              {!members.isPending && !members.isError && data.length === 0 && (
                <tr>
                  <td colSpan={10} className="p-6 text-center text-text-muted">
                    Không có hội viên phù hợp.
                  </td>
                </tr>
              )}
              {data.map((member, index) => (
                <tr key={member.id} className="border-t border-border align-top">
                  <td className="p-3 text-text-muted">{index + 1}</td>
                  <td className="p-3">
                    <p className="font-bold text-navy">{member.name}</p>
                    <div className="flex items-center gap-1.5">
                      <p className="text-xs text-text-muted">{member.employeeId}</p>
                      {member.employeeId.startsWith('ML-') && <Badge variant="neutral">Demo</Badge>}
                    </div>
                  </td>
                  <td className="p-3">
                    <p className="text-navy">{member.department}</p>
                    <p className="text-xs text-text-muted">{member.company}</p>
                  </td>
                  <td className="whitespace-nowrap p-3 text-xs text-text-muted">
                    {shortDate(member.joinedAt)}
                  </td>
                  <td className="whitespace-nowrap p-3 text-xs text-text-muted">
                    {shortDate(member.leftAt)}
                  </td>
                  <td className="max-w-48 p-3 text-xs">
                    {canViewSensitive ? (
                      <span className="text-navy">{member.reasonIn ?? '—'}</span>
                    ) : (
                      <span className="inline-flex items-center gap-1 text-text-muted">
                        <Lock aria-hidden="true" className="size-3" /> Đã ẩn
                      </span>
                    )}
                    {member.screening?.riskLevel && canViewSensitive && (
                      <p className="mt-1 text-[11px] text-warning">
                        Rủi ro:{' '}
                        {MHC_RISK_LABELS[member.screening.riskLevel] ?? member.screening.riskLevel}
                      </p>
                    )}
                  </td>
                  <td className="p-3 text-xs text-navy">{member.sport ?? '—'}</td>
                  <td className="p-3 text-xs">
                    {member.assignment ? (
                      <span className="font-semibold text-teal">{member.assignment.clubName}</span>
                    ) : (
                      <span className="text-text-muted">Chưa phân CLB</span>
                    )}
                    <p className="mt-1 text-[11px] text-text-muted">
                      {member.attendance.present} có mặt · {member.attendance.absent} vắng ·{' '}
                      {member.attendance.excused} có phép
                    </p>
                  </td>
                  <td className="p-3">
                    <StatusBadge status={member.status} />
                  </td>
                  <td className="p-3 text-right">
                    <Button
                      variant="ghost"
                      size="sm"
                      aria-label={`Sửa ${member.name}`}
                      onClick={() => {
                        setEditing(member)
                        setDialogOpen(true)
                      }}
                    >
                      <Pencil aria-hidden="true" className="size-4" />
                      Sửa
                    </Button>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Card>

      {dialogOpen && (
        <MhcMemberDialog
          open
          onOpenChange={(open) => {
            if (!open) {
              setDialogOpen(false)
              setEditing(null)
            }
          }}
          member={editing}
          canViewSensitive={canViewSensitive}
          eligibleClubs={eligibleClubs}
        />
      )}
      <MhcImportDialog open={importOpen} onOpenChange={setImportOpen} />
    </div>
  )
}
