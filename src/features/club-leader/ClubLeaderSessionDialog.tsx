import { useState } from 'react'

import { Button } from '@/components/ui/Button'
import { Checkbox } from '@/components/ui/Checkbox'
import { Dialog, DialogContent } from '@/components/ui/Dialog'
import { Select } from '@/components/ui/Select'
import { useToast } from '@/components/ui/toast-context'
import { toDateTimeLocal, toVietnamIso } from '@/features/admin/mhc/mhc-form-utils'
import type { LeaderSession, LeaderSessionStatus } from './club-leader-types'
import { useCreateMyClubSession, useUpdateMyClubSession } from './club-leader-query'

interface Props {
  open: boolean
  onOpenChange: (open: boolean) => void
  clubId: string
  session: LeaderSession | null
}

interface FormState {
  title: string
  startsAt: string
  endsAt: string
  location: string
  topic: string
  coach: string
  mhcRequired: boolean
  status: LeaderSessionStatus
}

const EMPTY_FORM: FormState = {
  title: '',
  startsAt: '',
  endsAt: '',
  location: '',
  topic: '',
  coach: '',
  mhcRequired: false,
  status: 'SCHEDULED',
}

function initialForm(session: LeaderSession | null): FormState {
  if (!session) return EMPTY_FORM
  return {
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

export function ClubLeaderSessionDialog({ open, onOpenChange, clubId, session }: Props) {
  const { toast } = useToast()
  const create = useCreateMyClubSession(clubId)
  const update = useUpdateMyClubSession(clubId)
  const [form, setForm] = useState<FormState>(() => initialForm(session))
  const [error, setError] = useState('')
  const saving = create.isPending || update.isPending

  async function submit() {
    setError('')
    const startsAt = toVietnamIso(form.startsAt)
    const endsAt = toVietnamIso(form.endsAt)
    if (!form.title.trim() || !startsAt || !endsAt || !form.location.trim()) {
      setError('Vui lòng nhập đầy đủ tên buổi, thời gian và địa điểm.')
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
        description="Buổi sinh hoạt do CLB của bạn tổ chức."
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
            Tên buổi tập <span className="text-error" aria-hidden="true">*</span>
            <input
              required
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
              Bắt đầu <span className="text-error" aria-hidden="true">*</span>
              <input
                required
                type="datetime-local"
                value={form.startsAt}
                onChange={(event) =>
                  setForm((current) => ({ ...current, startsAt: event.target.value }))
                }
                className="field-control mt-1.5"
              />
            </label>
            <label className="block text-sm font-semibold text-text">
              Kết thúc <span className="text-error" aria-hidden="true">*</span>
              <input
                required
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
            Địa điểm <span className="text-error" aria-hidden="true">*</span>
            <input
              required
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
            label="Gắn cờ bắt buộc với hội viên MHC"
            checked={form.mhcRequired}
            onChange={(event) =>
              setForm((current) => ({ ...current, mhcRequired: event.target.checked }))
            }
          />
          {session && (
            <Select
              label="Trạng thái buổi tập"
              value={form.status}
              onChange={(event) =>
                setForm((current) => ({
                  ...current,
                  status: event.target.value as LeaderSessionStatus,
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
