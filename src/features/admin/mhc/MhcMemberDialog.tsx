import { useState } from 'react'

import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent } from '@/components/ui/Dialog'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/toast-context'
import { useColleagues } from '@/features/profile/colleague-query'
import type {
  AdminMhcMember,
  MhcEligibleClub,
  MhcMemberStatus,
  MhcRiskLevel,
} from '@/features/mhc/mhc-types'
import { useCreateMhcMember, useUpdateMhcMember } from './mhc-admin-query'
import { toVietnamIso } from './mhc-form-utils'

interface MhcMemberDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  member: AdminMhcMember | null
  canViewSensitive: boolean
  eligibleClubs: MhcEligibleClub[]
}

interface FormState {
  employeeId: string
  joinedAt: string
  status: MhcMemberStatus
  leftAt: string
  reasonIn: string
  reasonOut: string
  sport: string
  notes: string
  clubId: string
  screeningYear: string
  riskLevel: MhcRiskLevel | ''
  screeningReason: string
}

const EMPTY_FORM: FormState = {
  employeeId: '',
  joinedAt: '',
  status: 'ACTIVE',
  leftAt: '',
  reasonIn: '',
  reasonOut: '',
  sport: '',
  notes: '',
  clubId: '',
  screeningYear: '',
  riskLevel: '',
  screeningReason: '',
}

function dateOnly(iso: string | null | undefined) {
  return iso ? iso.slice(0, 10) : ''
}

function initialForm(member: AdminMhcMember | null): FormState {
  if (!member) return EMPTY_FORM
  return {
    employeeId: member.employeeId,
    joinedAt: dateOnly(member.joinedAt),
    status: member.status,
    leftAt: dateOnly(member.leftAt),
    reasonIn: member.reasonIn ?? '',
    reasonOut: member.reasonOut ?? '',
    sport: member.sport ?? '',
    notes: member.notes ?? '',
    clubId: member.assignment?.clubId ?? '',
    screeningYear: String(member.screening?.year ?? member.screeningYear ?? ''),
    riskLevel: (member.screening?.riskLevel as MhcRiskLevel | null) ?? '',
    screeningReason: member.screening?.reason ?? '',
  }
}

export function MhcMemberDialog({
  open,
  onOpenChange,
  member,
  canViewSensitive,
  eligibleClubs,
}: MhcMemberDialogProps) {
  const { toast } = useToast()
  const colleagues = useColleagues('')
  const create = useCreateMhcMember()
  const update = useUpdateMhcMember()
  const [form, setForm] = useState<FormState>(() => initialForm(member))
  const [error, setError] = useState('')

  const field = <K extends keyof FormState>(key: K, value: FormState[K]) =>
    setForm((current) => ({ ...current, [key]: value }))

  const saving = create.isPending || update.isPending

  async function submit() {
    setError('')
    if (!member && !form.employeeId.trim()) {
      setError('Vui lòng chọn nhân viên.')
      return
    }
    const screeningYear = form.screeningYear ? Number(form.screeningYear) : undefined
    try {
      if (member) {
        await update.mutateAsync({
          memberId: member.id,
          input: {
            status: form.status,
            ...(form.status === 'LEFT' && form.leftAt
              ? { leftAt: toVietnamIso(`${form.leftAt}T08:00`) }
              : {}),
            ...(canViewSensitive && form.reasonOut ? { reasonOut: form.reasonOut } : {}),
            sport: form.sport,
            notes: form.notes,
            ...(form.clubId && form.status === 'ACTIVE' ? { clubId: form.clubId } : {}),
            ...(canViewSensitive && form.screeningYear ? { screeningYear } : {}),
            ...(canViewSensitive && form.riskLevel ? { riskLevel: form.riskLevel } : {}),
            ...(canViewSensitive && form.screeningReason
              ? { screeningReason: form.screeningReason }
              : {}),
          },
        })
        toast('Đã cập nhật hội viên MHC.', { variant: 'success' })
      } else {
        await create.mutateAsync({
          employeeId: form.employeeId.trim(),
          ...(form.joinedAt ? { joinedAt: toVietnamIso(`${form.joinedAt}T08:00`) } : {}),
          ...(form.reasonIn ? { reasonIn: form.reasonIn } : {}),
          ...(form.sport ? { sport: form.sport } : {}),
          ...(form.notes ? { notes: form.notes } : {}),
          ...(form.clubId ? { clubId: form.clubId } : {}),
          ...(canViewSensitive && form.screeningYear ? { screeningYear } : {}),
          ...(canViewSensitive && form.riskLevel ? { riskLevel: form.riskLevel } : {}),
          ...(canViewSensitive && form.screeningReason
            ? { screeningReason: form.screeningReason }
            : {}),
        })
        toast('Đã thêm hội viên MHC.', { variant: 'success' })
      }
      onOpenChange(false)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Không thể lưu hội viên.')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={member ? 'Cập nhật hội viên MHC' : 'Thêm hội viên MHC'}
        description={
          member
            ? `${member.name} · ${member.employeeId}`
            : 'Thêm nhân viên sau đợt khám sàng lọc sức khỏe.'
        }
        className="max-w-2xl"
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            void submit()
          }}
        >
          {member ? (
            <div className="rounded-lg bg-background p-3 text-sm">
              <p className="font-bold text-navy">{member.name}</p>
              <p className="text-xs text-text-muted">
                {member.employeeId} · {member.department} · {member.company}
              </p>
            </div>
          ) : (
            <Select
              label="Nhân viên"
              placeholder="Chọn nhân viên"
              value={form.employeeId}
              onChange={(event) => field('employeeId', event.target.value)}
              options={(colleagues.data ?? []).map((colleague) => ({
                value: colleague.id,
                label: `${colleague.name} · ${colleague.id} · ${colleague.department}`,
              }))}
              hint="Có thể tìm thấy nhân viên trong danh bạ đồng nghiệp."
            />
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-text">
              Ngày gia nhập
              <input
                type="date"
                value={form.joinedAt}
                onChange={(event) => field('joinedAt', event.target.value)}
                className="field-control mt-1.5"
                disabled={Boolean(member)}
              />
            </label>
            <Select
              label="Trạng thái"
              value={form.status}
              onChange={(event) => field('status', event.target.value as MhcMemberStatus)}
              options={[
                { value: 'ACTIVE', label: 'Hoạt động' },
                { value: 'SUSPENDED', label: 'Tạm dừng' },
                { value: 'LEFT', label: 'Đã ra hội' },
              ]}
              // Tạo mới luôn bắt đầu ở Hoạt động; chỉ sửa hội viên mới được đổi trạng thái.
              disabled={!member}
            />
          </div>

          {member && form.status === 'LEFT' && (
            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block text-sm font-semibold text-text">
                Ngày ra hội
                <input
                  type="date"
                  value={form.leftAt}
                  onChange={(event) => field('leftAt', event.target.value)}
                  className="field-control mt-1.5"
                />
              </label>
              {canViewSensitive && (
                <label className="block text-sm font-semibold text-text">
                  Lý do ra hội
                  <input
                    value={form.reasonOut}
                    onChange={(event) => field('reasonOut', event.target.value)}
                    className="field-control mt-1.5"
                    placeholder="Chuyển công tác, sức khỏe ổn định…"
                  />
                </label>
              )}
            </div>
          )}

          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-text">
              Môn thể thao
              <input
                value={form.sport}
                onChange={(event) => field('sport', event.target.value)}
                className="field-control mt-1.5"
                placeholder="Cầu lông, chạy bộ…"
              />
            </label>
            <Select
              label="CLB rèn luyện"
              placeholder="Chưa phân CLB"
              value={form.clubId}
              onChange={(event) => field('clubId', event.target.value)}
              options={eligibleClubs.map((club) => ({
                value: club.id,
                label: `${club.name} · ${club.memberCount} thành viên`,
              }))}
              disabled={form.status !== 'ACTIVE'}
            />
          </div>

          <label className="block text-sm font-semibold text-text">
            Ghi chú
            <textarea
              value={form.notes}
              onChange={(event) => field('notes', event.target.value)}
              rows={2}
              className="field-control mt-1.5 resize-none"
              placeholder="Ghi chú vận hành (không bắt buộc)"
            />
          </label>

          {canViewSensitive ? (
            <fieldset className="space-y-3 rounded-lg border border-warning/30 bg-warning/5 p-4">
              <legend className="px-1 text-xs font-bold uppercase tracking-wide text-warning">
                Dữ liệu sức khỏe · chỉ quản lý MHC
              </legend>
              <label className="block text-sm font-semibold text-text">
                Lý do gia nhập
                <input
                  value={form.reasonIn}
                  onChange={(event) => field('reasonIn', event.target.value)}
                  className="field-control mt-1.5"
                  placeholder="Viêm gan, mỡ máu…"
                  disabled={Boolean(member)}
                />
              </label>
              <div className="grid gap-4 sm:grid-cols-2">
                <label className="block text-sm font-semibold text-text">
                  Năm sàng lọc
                  <input
                    type="number"
                    min={2000}
                    max={2100}
                    value={form.screeningYear}
                    onChange={(event) => field('screeningYear', event.target.value)}
                    className="field-control mt-1.5"
                  />
                </label>
                <Select
                  label="Mức rủi ro"
                  placeholder="Chưa xác định"
                  value={form.riskLevel}
                  onChange={(event) => field('riskLevel', event.target.value as MhcRiskLevel | '')}
                  options={[
                    { value: 'LOW', label: 'Thấp' },
                    { value: 'MEDIUM', label: 'Trung bình' },
                    { value: 'HIGH', label: 'Cao' },
                  ]}
                />
              </div>
              <label className="block text-sm font-semibold text-text">
                Lý do sàng lọc
                <textarea
                  value={form.screeningReason}
                  onChange={(event) => field('screeningReason', event.target.value)}
                  rows={2}
                  className="field-control mt-1.5 resize-none"
                />
              </label>
            </fieldset>
          ) : (
            <p className="rounded-lg bg-background p-3 text-xs text-text-muted">
              Bạn không có quyền xem hoặc nhập dữ liệu sức khỏe chi tiết.
            </p>
          )}

          {error && (
            <p role="alert" className="rounded-lg bg-error/5 p-3 text-sm text-error">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2">
            <Button type="button" variant="secondary" onClick={() => onOpenChange(false)}>
              Hủy
            </Button>
            <Button type="submit" loading={saving}>
              {member ? 'Lưu thay đổi' : 'Thêm hội viên'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
