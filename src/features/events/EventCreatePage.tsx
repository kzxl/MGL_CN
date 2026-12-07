import { useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { ArrowLeft, CalendarPlus, CheckCircle2, Info } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ImageUploadField } from '@/components/ui/ImageUploadField'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/toast-context'
import { createApiEvent } from '@/features/admin/admin-api-service'
import { saveEventDraft } from '@/features/admin/admin-storage'
import { eventKeys } from '@/features/events/event-query'
import { isApiMode } from '@/lib/api-client'

const CATEGORY_OPTIONS = [
  { value: 'SPORTS', label: 'Thể thao' },
  { value: 'LEARNING', label: 'Học tập & Đổi mới' },
  { value: 'CULTURE', label: 'Văn hóa & Đời sống' },
  { value: 'CHARITY', label: 'Thiện nguyện' },
  { value: 'ENTERTAINMENT', label: 'Giải trí & Gắn kết' },
]

function toVietnamIso(localValue: string): string {
  const trimmed = localValue.trim()
  if (!trimmed) return ''
  if (/[zZ]$|[+-]\d{2}:\d{2}$/.test(trimmed)) return trimmed
  return `${trimmed.length === 16 ? `${trimmed}:00` : trimmed}+07:00`
}

function addHour(localValue: string): string {
  const date = new Date(localValue)
  if (Number.isNaN(date.getTime())) return ''
  date.setHours(date.getHours() + 1)
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`
}

/** Tạo sự kiện trực tiếp trong giao diện nhân viên — chỉ HR/ADMIN thấy nút và vào được route. */
export function EventCreatePage() {
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('CULTURE')
  const [startAt, setStartAt] = useState('')
  const [endAt, setEndAt] = useState('')
  const [location, setLocation] = useState('')
  const [capacity, setCapacity] = useState('100')
  const [description, setDescription] = useState('')
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [saved, setSaved] = useState(false)

  async function submit() {
    const startIso = toVietnamIso(startAt)
    const endIso = toVietnamIso(endAt)
    if (title.trim().length < 5) {
      toast('Tên sự kiện phải có ít nhất 5 ký tự.', { variant: 'error' })
      return
    }
    if (location.trim().length < 2) {
      toast('Vui lòng nhập địa điểm sự kiện.', { variant: 'error' })
      return
    }
    if (description.trim().length < 10) {
      toast('Mô tả sự kiện phải có ít nhất 10 ký tự.', { variant: 'error' })
      return
    }
    if (!capacity || Number(capacity) < 1) {
      toast('Sức chứa phải lớn hơn 0.', { variant: 'error' })
      return
    }
    if (!startIso || !endIso || new Date(endIso) <= new Date(startIso)) {
      toast('Thời gian kết thúc phải sau thời gian bắt đầu.', { variant: 'error' })
      return
    }

    setSaving(true)
    try {
      if (isApiMode()) {
        await createApiEvent({
          title: title.trim(),
          category,
          startAt: startIso,
          endAt: endIso,
          location: location.trim(),
          capacity: Number(capacity),
          description: description.trim(),
          status: 'PUBLISHED',
          imageUrl,
        })
        await queryClient.invalidateQueries({ queryKey: eventKeys.all })
      } else {
        saveEventDraft({
          id: `admin-event-${Date.now()}`,
          title: title.trim(),
          category,
          startAt: startIso,
          location: location.trim(),
          capacity: Number(capacity),
          description: description.trim(),
          status: 'PUBLISHED',
        })
      }
      setSaved(true)
    } catch (error) {
      toast(error instanceof Error ? error.message : 'Không thể lưu sự kiện.', {
        variant: 'error',
      })
    } finally {
      setSaving(false)
    }
  }

  if (saved)
    return (
      <Card className="mx-auto max-w-2xl py-12 text-center">
        <CheckCircle2 className="mx-auto size-14 text-teal" />
        <h1 className="mt-4 font-heading text-2xl font-bold text-navy">Đã xuất bản sự kiện</h1>
        <p className="mt-2 text-sm text-text-muted">
          Sự kiện đã xuất hiện trong danh mục Sự kiện của toàn bộ nhân viên.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-2">
          <Link
            to="/events"
            className="inline-flex min-h-11 items-center rounded-lg bg-primary px-5 text-sm font-bold text-white"
          >
            Xem danh sách sự kiện
          </Link>
          <Button
            variant="secondary"
            onClick={() => {
              setSaved(false)
              setTitle('')
              setStartAt('')
              setEndAt('')
              setLocation('')
              setDescription('')
              setImageUrl(null)
            }}
          >
            Tạo sự kiện khác
          </Button>
        </div>
      </Card>
    )

  return (
    <div className="mx-auto flex w-full max-w-4xl flex-col gap-5">
      <Link
        to="/events"
        className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-text-muted hover:text-primary-strong"
      >
        <ArrowLeft aria-hidden="true" className="size-4" /> Sự kiện
      </Link>

      <header>
        <div className="inline-flex items-center gap-2 rounded-full bg-primary/10 px-3 py-1 text-xs font-bold text-primary-strong">
          <CalendarPlus aria-hidden="true" className="size-3.5" /> Kế hoạch sự kiện
        </div>
        <h1 className="mt-3 font-heading text-3xl font-bold text-navy">Tạo kế hoạch sự kiện</h1>
        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-text-muted">
          Tạo sự kiện nội bộ ngay tại giao diện nhân viên. Chỉ tài khoản HR hoặc ADMIN thấy nút và
          có quyền xuất bản.
        </p>
      </header>

      <Card className="space-y-5">
        <Input
          required
          label="Tên sự kiện"
          value={title}
          onChange={(event) => setTitle(event.target.value)}
          placeholder="Ví dụ: Giải bóng đá Mỹ Lan mùa 4"
        />
        <div className="grid gap-4 md:grid-cols-2">
          <Select
            label="Danh mục"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            options={CATEGORY_OPTIONS}
          />
          <Input
            required
            type="number"
            min="1"
            label="Sức chứa"
            value={capacity}
            onChange={(event) => setCapacity(event.target.value)}
          />
        </div>
        <div className="grid gap-4 md:grid-cols-2">
          <Input
            required
            type="datetime-local"
            label="Bắt đầu"
            value={startAt}
            onChange={(event) => {
              setStartAt(event.target.value)
              if (!endAt) setEndAt(addHour(event.target.value))
            }}
          />
          <Input
            required
            type="datetime-local"
            label="Kết thúc"
            value={endAt}
            onChange={(event) => setEndAt(event.target.value)}
          />
        </div>
        <Input
          required
          label="Địa điểm"
          value={location}
          onChange={(event) => setLocation(event.target.value)}
          placeholder="Ví dụ: Sân vận động KCN Long Đức"
        />
        <Textarea
          required
          label="Mô tả sự kiện"
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          rows={7}
          placeholder="Mục tiêu, đối tượng tham gia và nội dung chính…"
        />
        <ImageUploadField
          label="Ảnh bìa sự kiện"
          value={imageUrl}
          onChange={setImageUrl}
          disabled={saving}
        />
        <div className="flex items-start gap-2 rounded-lg bg-background p-3 text-xs text-text-muted">
          <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-primary" />
          <span>
            Sự kiện xuất bản sẽ hiện ngay trong mục Sự kiện. Kiểm tra kỹ thời gian và địa điểm trước
            khi gửi.
          </span>
        </div>
        <div className="flex justify-end">
          <Button
            loading={saving}
            disabled={
              !title.trim() ||
              !startAt ||
              !endAt ||
              !location.trim() ||
              !description.trim() ||
              !capacity ||
              Number(capacity) <= 0
            }
            onClick={() => void submit()}
          >
            Xuất bản sự kiện
          </Button>
        </div>
      </Card>
    </div>
  )
}
