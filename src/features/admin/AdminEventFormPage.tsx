import { CheckCircle2, Save } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Input } from '@/components/ui/Input'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
import { saveEventDraft } from './admin-storage'
import { createApiEvent } from './admin-api-service'
import { isApiMode } from '@/lib/api-client'

export function AdminEventFormPage() {
  const [title, setTitle] = useState('')
  const [category, setCategory] = useState('CULTURE')
  const [startAt, setStartAt] = useState('')
  const [location, setLocation] = useState('')
  const [capacity, setCapacity] = useState('100')
  const [description, setDescription] = useState('')
  const [saved, setSaved] = useState<'DRAFT' | 'PUBLISHED' | null>(null)
  function submit(status: 'DRAFT' | 'PUBLISHED') {
    if (isApiMode()) {
      const start = new Date(startAt).toISOString()
      const end = new Date(new Date(startAt).getTime() + 60 * 60 * 1000).toISOString()
      void createApiEvent({
        title: title.trim(),
        category,
        startAt: start,
        endAt: end,
        location: location.trim(),
        capacity: Number(capacity),
        description: description.trim(),
        status,
      }).then(() => setSaved(status))
      return
    }
    saveEventDraft({
      id: `admin-event-${Date.now()}`,
      title: title.trim(),
      category,
      startAt,
      location: location.trim(),
      capacity: Number(capacity),
      description: description.trim(),
      status,
    })
    setSaved(status)
  }
  if (saved)
    return (
      <Card className="mx-auto max-w-2xl py-12 text-center">
        <CheckCircle2 className="mx-auto size-14 text-teal" />
        <h1 className="mt-4 text-2xl font-bold text-navy">
          {saved === 'PUBLISHED' ? 'Đã xuất bản sự kiện' : 'Đã lưu bản nháp'}
        </h1>
        <p className="mt-2 text-text-muted">
          Thông tin đã được lưu vào dữ liệu quản trị trên thiết bị này.
        </p>
        <Link
          to="/admin/events"
          className="mt-6 inline-flex rounded-lg bg-primary px-5 py-3 font-bold text-white"
        >
          Về danh sách sự kiện
        </Link>
      </Card>
    )
  return (
    <form
      onSubmit={(e) => {
        e.preventDefault()
        submit('PUBLISHED')
      }}
      className="space-y-5"
    >
      <header>
        <h1 className="text-3xl font-bold text-navy">Tạo sự kiện mới</h1>
        <p className="mt-2 text-sm text-text-muted">
          Thiết lập nội dung, lịch trình và sức chứa trước khi xuất bản.
        </p>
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
              label="Danh mục"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              options={[
                { value: 'CULTURE', label: 'Văn hóa & Đời sống' },
                { value: 'SPORTS', label: 'Thể thao' },
                { value: 'LEARNING', label: 'Học tập & Đổi mới' },
                { value: 'CHARITY', label: 'Thiện nguyện' },
              ]}
            />
            <Input
              required
              type="datetime-local"
              label="Thời gian bắt đầu"
              value={startAt}
              onChange={(e) => setStartAt(e.target.value)}
            />
          </div>
          <div className="grid gap-4 md:grid-cols-2">
            <Input
              required
              label="Địa điểm"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
            <Input
              required
              type="number"
              min="1"
              label="Sức chứa"
              value={capacity}
              onChange={(e) => setCapacity(e.target.value)}
            />
          </div>
          <Textarea
            required
            label="Mô tả sự kiện"
            value={description}
            onChange={(e) => setDescription(e.target.value)}
            rows={8}
          />
        </Card>
        <aside>
          <Card className="sticky top-24">
            <h2 className="font-bold text-navy">Kiểm tra trước khi đăng</h2>
            <ul className="mt-4 space-y-3 text-sm text-text-muted">
              <li>• Tên và mô tả rõ ràng</li>
              <li>• Thời gian, địa điểm chính xác</li>
              <li>• Sức chứa phù hợp</li>
              <li>• Sau khi xuất bản sẽ xuất hiện ở trang Khám phá</li>
            </ul>
            <div className="mt-6 space-y-3">
              <Button
                type="submit"
                fullWidth
                disabled={!title.trim() || !startAt || !location.trim()}
              >
                Xuất bản sự kiện
              </Button>
              <Button
                type="button"
                variant="secondary"
                fullWidth
                iconLeft={<Save className="size-4" />}
                disabled={!title.trim()}
                onClick={() => submit('DRAFT')}
              >
                Lưu bản nháp
              </Button>
            </div>
          </Card>
        </aside>
      </div>
    </form>
  )
}
