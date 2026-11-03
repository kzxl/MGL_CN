import { useState } from 'react'

import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Checkbox'
import { Dialog, DialogContent } from '@/components/ui/Dialog'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/toast-context'
import { useClubs } from '@/features/clubs/club-query'
import type { AdminMhcSession, MhcSessionStatus } from '@/features/mhc/mhc-types'
import { useCreateMhcSession, useUpdateMhcSession } from './mhc-admin-query'
import { toDateTimeLocal, toVietnamIso } from './mhc-form-utils'

interface MhcSessionDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  session: AdminMhcSession | null
}

interface FormState {
  clubId: string
  title: string
  startsAt: string
  endsAt: string
  location: string
  topic: string
  coach: string
  mhcRequired: boolean
  status: MhcSessionStatus
}

const EMPTY_FORM: FormState = {
  clubId: '',
  title: '',
  startsAt: '',
  endsAt: '',
  location: '',
  topic: '',
  coach: '',
  mhcRequired: true,
  status: 'SCHEDULED',
}

function initialForm(session: AdminMhcSession | null): FormState {
  if (!session) return EMPTY_FORM
  return {
    clubId: session.clubId,
    title: session.title,
    startsAt: toDateTimeLocal(session.startsAt),
    endsAt: toDateTimeLocal(session.endsAt),
    location: session.location,
    topic: session.topic ?? '',
    coach: session.coach ?? '',
    mhcRequired: session.mhcRequired,
    status: session.status,
  }
}

export function MhcSessionDialog({ open, onOpenChange, session }: MhcSessionDialogProps) {
  const { toast } = useToast()
  const clubs = useClubs({ q: '', category: '', joinedOnly: false })
  const create = useCreateMhcSession()
  const update = useUpdateMhcSession()
  const [form, setForm] = useState<FormState>(() => initialForm(session))
  const [error, setError] = useState('')

  const saving = create.isPending || update.isPending
  const clubOptions = (clubs.data ?? []).map((club) => ({
    value: club.id,
    label: `${club.name}${club.mhcEligible ? ' · MHC' : ''}`,
  }))
  const selectedClub = (clubs.data ?? []).find((club) => club.id === form.clubId)
  const canRequireMhc = selectedClub?.mhcEligible ?? false

  async function submit() {
    setError('')
    const startsAt = toVietnamIso(form.startsAt)
    const endsAt = toVietnamIso(form.endsAt)
    if (!form.clubId || !form.title.trim() || !startsAt || !endsAt || !form.location.trim()) {
      setError('Vui lòng nhập đầy đủ CLB, tên buổi, thời gian và địa điểm.')
      return
    }
    try {
      if (session) {
        await update.mutateAsync({
          sessionId: session.id,
          input: {
            title: form.title.trim(),
            startsAt,
            endsAt,
            location: form.location.trim(),
            topic: form.topic.trim() || undefined,
            coach: form.coach.trim() || undefined,
            mhcRequired: form.mhcRequired,
            status: form.status,
          },
        })
        toast('Đã cập nhật buổi tập.', { variant: 'success' })
      } else {
        await create.mutateAsync({
          clubId: form.clubId,
          title: form.title.trim(),
          startsAt,
          endsAt,
          location: form.location.trim(),
          topic: form.topic.trim() || undefined,
          coach: form.coach.trim() || undefined,
          mhcRequired: form.mhcRequired,
        })
        toast('Đã tạo buổi tập mới.', { variant: 'success' })
      }
      onOpenChange(false)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Không thể lưu buổi tập.')
    }
  }

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title={session ? 'Cập nhật buổi tập' : 'Thêm buổi tập'}
        description="Buổi tập của CLB, có thể gắn cờ bắt buộc với hội viên MHC."
        className="max-w-2xl"
      >
        <form
          className="space-y-4"
          onSubmit={(event) => {
            event.preventDefault()
            void submit()
          }}
        >
          <Select
            label="Câu lạc bộ"
            placeholder="Chọn CLB"
            value={form.clubId}
            onChange={(event) => {
              const nextClubId = event.target.value
              const nextClub = (clubs.data ?? []).find((club) => club.id === nextClubId)
              setForm((current) => ({
                ...current,
                clubId: nextClubId,
                mhcRequired: nextClub?.mhcEligible ? current.mhcRequired : false,
              }))
            }}
            options={clubOptions}
            disabled={Boolean(session)}
            hint="Chỉ CLB thể thao đủ điều kiện mới nên gắn cờ MHC."
          />
          <label className="block text-sm font-semibold text-text">
            Tên buổi tập
            <input
              value={form.title}
              onChange={(event) =>
                setForm((current) => ({ ...current, title: event.target.value }))
              }
              className="field-control mt-1.5"
              placeholder="Rèn luyện sức khỏe · CLB Cầu lông Chiến Binh"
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
              placeholder="Nhà thi đấu đa năng Mỹ Lan"
            />
          </label>
          <div className="grid gap-4 sm:grid-cols-2">
            <label className="block text-sm font-semibold text-text">
              Chủ đề
              <input
                value={form.topic}
                onChange={(event) =>
                  setForm((current) => ({ ...current, topic: event.target.value }))
                }
                className="field-control mt-1.5"
                placeholder="Thể lực, chiến thuật…"
              />
            </label>
            <label className="block text-sm font-semibold text-text">
              HLV / phụ trách
              <input
                value={form.coach}
                onChange={(event) =>
                  setForm((current) => ({ ...current, coach: event.target.value }))
                }
                className="field-control mt-1.5"
                placeholder="Đỗ Hoàng Minh"
              />
            </label>
          </div>
          <Checkbox
            label="Bắt buộc với hội viên MHC"
            checked={form.mhcRequired && canRequireMhc}
            disabled={!canRequireMhc}
            onChange={(event) =>
              setForm((current) => ({ ...current, mhcRequired: event.target.checked }))
            }
          />
          {!canRequireMhc && form.clubId && (
            <p className="text-xs text-text-muted">
              CLB này không đủ điều kiện MHC, buổi tập chỉ mang tính tự nguyện.
            </p>
          )}
          {session && (
            <Select
              label="Trạng thái buổi tập"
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
              {session ? 'Lưu thay đổi' : 'Tạo buổi tập'}
            </Button>
          </div>
        </form>
      </DialogContent>
    </Dialog>
  )
}
