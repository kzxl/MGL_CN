import { CheckCircle2, Save, Trash2, Undo2 } from 'lucide-react'
import { useEffect, useState } from 'react'
import { useQueryClient } from '@tanstack/react-query'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'

import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Checkbox } from '@/components/ui/Checkbox'
import { Dialog, DialogContent } from '@/components/ui/Dialog'
import { ImageUploadField } from '@/components/ui/ImageUploadField'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/toast-context'
import { eventKeys } from '@/features/events/event-query'
import { isApiMode } from '@/lib/api-client'
import {
  createApiEvent,
  deleteApiEvent,
  getApiAdminEvent,
  updateApiEvent,
} from './admin-api-service'
import { validateEventFormInput } from './admin-event-form-utils'
import { saveEventDraft } from './admin-storage'

/** Chuyển ISO sang giá trị input datetime-local theo múi giờ trình duyệt. */
function toDateTimeLocal(value: string | undefined | null) {
  if (!value) return ''
  const date = new Date(value)
  if (Number.isNaN(date.getTime())) return ''
  const pad = (part: number) => String(part).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`
}

export function AdminEventFormPage() {
  const apiMode = isApiMode()
  const { toast } = useToast()
  const queryClient = useQueryClient()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const editId = searchParams.get('edit')
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('CULTURE')
  const [startAt, setStartAt] = useState('')
  const [endAt, setEndAt] = useState('')
  const [location, setLocation] = useState('')
  const [capacity, setCapacity] = useState('100')
  const [description, setDescription] = useState('')
  const [enableQrCheckin, setEnableQrCheckin] = useState(true)
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [saved, setSaved] = useState<'DRAFT' | 'PUBLISHED' | null>(null)
  const [saving, setSaving] = useState<'DRAFT' | 'PUBLISHED' | null>(null)
  const [deleteOpen, setDeleteOpen] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [error, setError] = useState('')

  useEffect(() => {
    if (!apiMode || !editId) return
    let cancelled = false
    getApiAdminEvent(editId)
      .then((event) => {
        if (cancelled || !event) return
        setTitle(event.title)
        setCategory(event.category)
        setStartAt(toDateTimeLocal(event.start_at))
        setEndAt(toDateTimeLocal(event.end_at))
        setLocation(event.location)
        setCapacity(String(event.capacity))
        setDescription(event.description)
        setImageUrl(event.image_url ?? null)
      })
      .catch((caught: unknown) => {
        if (cancelled) return
        setError(caught instanceof Error ? caught.message : 'Không tải được sự kiện cần sửa.')
      })
    return () => {
      cancelled = true
    }
  }, [apiMode, editId])

  const validation = validateEventFormInput({
    title,
    category,
    startAt,
    location,
    capacity,
    description,
  })

  const isDateRangeInvalid = Boolean(
    startAt && endAt && new Date(endAt).getTime() <= new Date(startAt).getTime(),
  )

  async function submit(status: 'DRAFT' | 'PUBLISHED') {
    setError('')

    if (status === 'PUBLISHED') {
      if (apiMode && !validation.valid) {
        setError('Vui lòng điền đúng và đủ các trường trước khi xuất bản sự kiện.')
        return
      }
      if (isDateRangeInvalid) {
        setError('Thời gian kết thúc phải sau thời gian bắt đầu.')
        return
      }
    } else {
      // DRAFT mode: không bắt buộc bất kỳ trường nào, tự động điền tiêu đề mặc định nếu trống
    }

    setSaving(status)
    try {
      const now = Date.now()
      const effectiveTitle = title.trim() || 'Bản nháp sự kiện mới'
      const startIso = startAt
        ? new Date(startAt).toISOString()
        : new Date(now + 7 * 86400000).toISOString()
      const endIso = endAt
        ? new Date(endAt).toISOString()
        : new Date(new Date(startIso).getTime() + 7200000).toISOString()

      const input = {
        title: effectiveTitle,
        category,
        startAt: startIso,
        endAt: endIso,
        location: location.trim() || 'Chưa cập nhật địa điểm',
        capacity: Number(capacity) > 0 ? Number(capacity) : 100,
        description: description.trim() || 'Bản nháp đang soạn thảo.',
        status,
        imageUrl,
      }

      if (apiMode) {
        if (editId) await updateApiEvent(editId, input)
        else await createApiEvent(input)
        await queryClient.invalidateQueries({ queryKey: ['admin', 'events'] })
        await queryClient.invalidateQueries({ queryKey: eventKeys.all })
      } else {
        saveEventDraft({
          id: editId ?? `admin-event-${Date.now()}`,
          title: title.trim(),
          category,
          startAt: startIso,
          location: location.trim(),
          capacity: Number(capacity) || 100,
          description: description.trim(),
          status,
        })
      }
      setSaved(status)
      toast(status === 'PUBLISHED' ? 'Đã xuất bản sự kiện.' : 'Đã lưu bản nháp.', {
        variant: 'success',
      })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Không lưu được sự kiện.')
    } finally {
      setSaving(null)
    }
  }

  async function removeEvent() {
    if (!editId || !apiMode) return
    setDeleting(true)
    setError('')
    try {
      await deleteApiEvent(editId)
      await queryClient.invalidateQueries({ queryKey: ['admin', 'events'] })
      await queryClient.invalidateQueries({ queryKey: eventKeys.all })
      toast('Đã xóa sự kiện.', { variant: 'success' })
      void navigate('/admin/events', { replace: true })
    } catch (caught) {
      const message = caught instanceof Error ? caught.message : 'Không xóa được sự kiện.'
      setError(message)
      toast(message, { variant: 'error' })
    } finally {
      setDeleting(false)
      setDeleteOpen(false)
    }
  }

  if (saved)
    return (
      <Card className="mx-auto max-w-2xl py-12 text-center">
        <CheckCircle2 className="mx-auto size-14 text-teal" />
        <h1 className="mt-4 text-2xl font-bold text-navy">
          {saved === 'PUBLISHED' ? 'Đã xuất bản sự kiện thành công' : 'Đã lưu bản nháp sự kiện'}
        </h1>
        <p className="mt-2 text-text-muted">
          {saved === 'PUBLISHED'
            ? 'Sự kiện đã mở và hiển thị trên Cổng nhân viên để đăng ký tham gia.'
            : 'Thông tin bản nháp đã được lưu. Bạn có thể quay lại chỉnh sửa và xuất bản bất cứ lúc nào.'}
        </p>
        <div className="mt-6 flex justify-center gap-3">
          <Link
            to="/admin/events"
            className="inline-flex rounded-lg bg-primary px-5 py-3 font-bold text-white shadow-sm hover:bg-primary-strong"
          >
            Về danh sách sự kiện
          </Link>
          <Button variant="secondary" onClick={() => setSaved(null)}>
            Tiếp tục chỉnh sửa
          </Button>
        </div>
      </Card>
    )

  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        void submit('PUBLISHED')
      }}
      className="space-y-5"
    >
      <header className="flex flex-col justify-between gap-4 sm:flex-row sm:items-center">
        <div>
          <h1 className="text-3xl font-bold text-navy">
            {editId ? 'Chỉnh sửa sự kiện' : 'Tạo sự kiện mới'}
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            Thiết lập nội dung, lịch trình và cấu hình vận hành trước khi xuất bản.
          </p>
        </div>
        <Link
          to="/admin/events"
          className="inline-flex items-center gap-1.5 self-start text-sm font-semibold text-text-muted hover:text-navy"
        >
          <Undo2 className="size-4" />
          Hủy / Quay lại danh sách
        </Link>
      </header>

      <div className="grid gap-5 xl:grid-cols-[1fr_340px]">
        <Card className="space-y-5">
          <Input
            required
            label="Tên sự kiện"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
            placeholder="Ví dụ: Ngày hội Gia đình Mỹ Lan 2026"
          />
          <div className="grid gap-4 md:grid-cols-2">
            <Select
              label="Danh mục sự kiện"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              options={[
                { value: 'CULTURE', label: 'Văn hóa & Đời sống' },
                { value: 'SPORTS', label: 'Thể thao' },
                { value: 'LEARNING', label: 'Học tập & Đổi mới' },
                { value: 'CHARITY', label: 'Thiện nguyện' },
                { value: 'ENTERTAINMENT', label: 'Giải trí & Gắn kết' },
              ]}
            />
            <div className="space-y-1">
              <Input
                type="datetime-local"
                label="Thời gian bắt đầu"
                value={startAt}
                onChange={(e) => setStartAt(e.target.value)}
              />
            </div>
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <div className="space-y-1">
              <Input
                type="datetime-local"
                label="Thời gian kết thúc"
                value={endAt}
                onChange={(e) => setEndAt(e.target.value)}
              />
              {isDateRangeInvalid && (
                <p className="text-xs font-semibold text-error">
                  Thời gian kết thúc phải diễn ra sau thời gian bắt đầu.
                </p>
              )}
            </div>
            <Input
              label="Địa điểm tổ chức"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
              placeholder="Ví dụ: Hội trường Sen Trắng / Sân bóng đá Mỹ Lan"
            />
          </div>

          <div className="grid gap-4 md:grid-cols-2">
            <Input
              type="number"
              min="1"
              max="10000"
              label="Sức chứa (số lượng người tham gia tối đa)"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
            />
            <div className="flex items-center pt-6">
              <Checkbox
                label="Bật tính năng Check-in bằng QR tại sảnh sự kiện"
                checked={enableQrCheckin}
                onChange={(e) => setEnableQrCheckin(e.target.checked)}
              />
            </div>
          </div>

          <Textarea
            label="Mô tả sự kiện"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={8}
            placeholder="Nội dung chi tiết chương trình, quy định tham gia và thông tin liên hệ…"
          />

          <ImageUploadField
            label="Ảnh bìa sự kiện (tỉ lệ 16:9, tối đa 5 MB)"
            value={imageUrl}
            onChange={setImageUrl}
            disabled={saving !== null || deleting}
          />
        </Card>

        <aside>
          <Card className="sticky top-24">
            <h2 className="font-bold text-navy">Kiểm tra trước khi đăng</h2>
            <ul className="mt-4 space-y-3 text-sm text-text-muted">
              <li>• Tên sự kiện rõ ràng, thu hút</li>
              <li>• Thời gian, địa điểm chính xác</li>
              <li>• Sức chứa phù hợp với địa điểm</li>
              <li>• Sau khi xuất bản sẽ hiển thị ngay cho nhân viên</li>
            </ul>

            {apiMode && !validation.valid && (
              <p className="mt-4 text-xs text-warning">
                Lưu ý: Để <strong>Xuất bản</strong>, cần điền đủ tên (≥5 ký tự), địa điểm (≥2), mô
                tả (≥10), sức chứa và thời gian hợp lệ. Bạn luôn có thể <strong>Lưu bản nháp</strong>{' '}
                để hoàn thiện sau.
              </p>
            )}

            {error && (
              <p role="alert" className="mt-4 text-sm font-semibold text-error">
                {error}
              </p>
            )}

            <div className="mt-6 space-y-3">
              <Button
                type="submit"
                fullWidth
                loading={saving === 'PUBLISHED'}
                disabled={!validation.valid || isDateRangeInvalid || saving !== null}
              >
                Xuất bản sự kiện
              </Button>
              <Button
                type="button"
                variant="secondary"
                fullWidth
                iconLeft={<Save className="size-4" />}
                loading={saving === 'DRAFT'}
                disabled={saving !== null}
                onClick={() => void submit('DRAFT')}
              >
                Lưu bản nháp
              </Button>
              {editId && apiMode && (
                <Button
                  type="button"
                  variant="danger"
                  fullWidth
                  iconLeft={<Trash2 className="size-4" />}
                  disabled={saving !== null || deleting}
                  onClick={() => setDeleteOpen(true)}
                >
                  Xóa sự kiện
                </Button>
              )}
            </div>
          </Card>
        </aside>
      </div>

      <Dialog open={deleteOpen} onOpenChange={setDeleteOpen}>
        <DialogContent
          title="Xóa sự kiện?"
          description={`Sự kiện “${title}” và toàn bộ đăng ký liên quan sẽ bị xóa. Thao tác này không thể hoàn tác.`}
        >
          <div className="flex justify-end gap-2">
            <Button variant="secondary" onClick={() => setDeleteOpen(false)}>
              Hủy
            </Button>
            <Button variant="danger" loading={deleting} onClick={() => void removeEvent()}>
              Xóa sự kiện
            </Button>
          </div>
        </DialogContent>
      </Dialog>
    </form>
  )
}
