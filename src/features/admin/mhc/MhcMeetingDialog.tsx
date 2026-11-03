import { useState } from 'react'

import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent } from '@/components/ui/Dialog'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/toast-context'
import type { AdminMhcMeeting, MhcMeetingInput, MhcSessionStatus } from '@/features/mhc/mhc-types'
import { useCreateMhcMeeting, useUpdateMhcMeeting } from './mhc-admin-query'
import { toDateTimeLocal, toVietnamIso } from './mhc-form-utils'

interface MhcMeetingDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  meeting: AdminMhcMeeting | null
}

interface FormState {
  title: string
  startsAt: string
  endsAt: string
  location: string
  notes: string
  status: MhcSessionStatus
}

const EMPTY_FORM: FormState = {
  title: '',
  startsAt: '',
  endsAt: '',
  location: '',
  notes: '',
  status: 'SCHEDULED',
}

function initialForm(meeting: AdminMhcMeeting | null): FormState {
  if (!meeting) return EMPTY_FORM
  return {
    title: meeting.title,
    startsAt: toDateTimeLocal(meeting.startsAt),
    endsAt: toDateTimeLocal(meeting.endsAt),
    location: meeting.location,
    notes: meeting.notes ?? '',
    status: meeting.status,
  }
}

export function MhcMeetingDialog({ open, onOpenChange, meeting }: MhcMeetingDialogProps) {
  const { toast } = useToast()
  const create = useCreateMhcMeeting()
  const update = useUpdateMhcMeeting()
  const [form, setForm] = useState<FormState>(() => initialForm(meeting))
  const [error, setError] = useState('')

  const saving = create.isPending || update.isPending

  async function submit() {
    setError('')
    const startsAt = toVietnamIso(form.startsAt)
    const endsAt = toVietnamIso(form.endsAt)
    if (!form.title.trim() || !startsAt || !endsAt || !form.location.trim()) {
      setError('Vui lòng nhập đầy đủ tên buổi họp, thời gian và địa điểm.')
      return
    }
    if (new Date(endsAt) <= new Date(startsAt)) {
      setError('Giờ kết thúc phải sau giờ bắt đầu.')
      return
    }
    const input: MhcMeetingInput = {
      title: form.title.trim(),
      startsAt,
      endsAt,
      location: form.location.trim(),
      ...(form.notes.trim() ? { notes: form.notes.trim() } : {}),
      status: form.status,
    }
    try {
      if (meeting) {
        await update.mutateAsync({ meetingId: meeting.id, input })
        toast('Đã cập nhật buổi họp Hội MHC.', { variant: 'success' })
      } else {
        await create.mutateAsync(input)
        toast('Đã tạo buổi họp Hội MHC.', { variant: 'success' })
      }
      onOpenChange(false)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Không thể lưu buổi họp.')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={meeting ? 'Cập nhật buổi họp' : 'Thêm buổi họp Hội MHC'}
        description="Buổi họp riêng của Hội MHC, không gắn với CLB thể thao."
        className="max-w-2xl"
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            void submit()
          }}
        >
          <label className="block text-sm font-semibold text-text">
            Tên buổi họp
            <input
              value={form.title}
              onChange={(event) =>
                setForm((current) => ({ ...current, title: event.target.value }))
              }
              className="field-control mt-1.5"
              placeholder="Họp Hội MHC tháng 11/2026"
              maxLength={160}
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-text">
              Bắt đầu
              <input
                type="datetime-local"
                value={form.startsAt}
                onChange={(event) =>
                  setForm((current) => ({ ...current, startsAt: event.target.value }))
                }
                className="field-control mt-1.5"
              />
            </label>
            <label className="block text-sm font-semibold text-text">
              Kết thúc
              <input
                type="datetime-local"
                value={form.endsAt}
                onChange={(event) =>
                  setForm((current) => ({ ...current, endsAt: event.target.value }))
                }
                className="field-control mt-1.5"
              />
            </label>
          </div>
          <label className="block text-sm font-semibold text-text">
            Địa điểm
            <input
              value={form.location}
              onChange={(event) =>
                setForm((current) => ({ ...current, location: event.target.value }))
              }
              className="field-control mt-1.5"
              placeholder="Phòng họp 2 - Tòa nhà Mỹ Lan"
            />
          </label>
          <label className="block text-sm font-semibold text-text">
            Nội dung / ghi chú
            <textarea
              value={form.notes}
              onChange={(event) =>
                setForm((current) => ({ ...current, notes: event.target.value }))
              }
              className="field-control mt-1.5 resize-none"
              rows={3}
              maxLength={2000}
              placeholder="Báo cáo kết quả rèn luyện, kế hoạch tháng tới…"
            />
          </label>
          <Select
            label="Trạng thái"
            value={form.status}
            onChange={(event) =>
              setForm((current) => ({
                ...current,
                status: event.target.value as MhcSessionStatus,
              }))
            }
            options={[
              { value: 'SCHEDULED', label: 'Sắp diễn ra' },
              { value: 'COMPLETED', label: 'Đã kết thúc' },
              { value: 'CANCELLED', label: 'Đã hủy' },
            ]}
          />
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
              {meeting ? 'Lưu thay đổi' : 'Tạo buổi họp'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
