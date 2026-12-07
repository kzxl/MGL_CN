import { useState, type ReactNode } from 'react'

import { PageContainer } from '@/components/layout/PageContainer'
import { Avatar } from '@/components/ui/Avatar'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Checkbox } from '@/components/ui/Checkbox'
import { Dialog, DialogContent, DialogTrigger } from '@/components/ui/Dialog'
import { EmptyState } from '@/components/ui/EmptyState'
import { ErrorState } from '@/components/ui/ErrorState'
import { IconButton } from '@/components/ui/IconButton'
import { Input } from '@/components/ui/Input'
import { ResponsiveSheet } from '@/components/ui/ResponsiveSheet'
import { Select } from '@/components/ui/Select'
import { Skeleton } from '@/components/ui/Skeleton'
import { Spinner } from '@/components/ui/Spinner'
import { Switch } from '@/components/ui/Switch'
import { Tabs } from '@/components/ui/Tabs'
import { Textarea } from '@/components/ui/Textarea'
import { useToast } from '@/components/ui/toast-context'
import { VisuallyHidden } from '@/components/ui/VisuallyHidden'
import { useAuth } from '@/features/auth/AuthContext'
import { Bell, Calendar, Heart, Search, User } from 'lucide-react'

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section aria-label={title} className="flex flex-col gap-4 border-t border-border pt-8">
      <h2 className="font-heading text-xl font-semibold text-navy">{title}</h2>
      <div className="flex flex-wrap items-start gap-4">{children}</div>
    </section>
  )
}

const COLOR_TOKENS = [
  { name: 'Primary', css: 'var(--color-primary)' },
  { name: 'Primary strong', css: 'var(--color-primary-strong)' },
  { name: 'Navy', css: 'var(--color-navy)' },
  { name: 'Background', css: 'var(--color-background)' },
  { name: 'Surface', css: 'var(--color-surface)' },
  { name: 'Teal', css: 'var(--color-teal)' },
  { name: 'Gold', css: 'var(--color-gold)' },
  { name: 'Text', css: 'var(--color-text)' },
  { name: 'Text muted', css: 'var(--color-text-muted)' },
  { name: 'Border', css: 'var(--color-border)' },
  { name: 'Error', css: 'var(--color-error)' },
  { name: 'Success', css: 'var(--color-success)' },
  { name: 'Warning', css: 'var(--color-warning)' },
  { name: 'Info', css: 'var(--color-info)' },
]

const TYPE_SCALE = [
  {
    label: 'Display / Heading 1 — Plus Jakarta Sans 30/38 bold',
    className: 'font-heading text-3xl font-bold',
    sample: 'Sự kiện Team Building Mỹ Lan 2026',
  },
  {
    label: 'Heading 2 — Plus Jakarta Sans 24/32 semibold',
    className: 'font-heading text-2xl font-semibold',
    sample: 'Khám phá sự kiện sắp tới',
  },
  {
    label: 'Title — Plus Jakarta Sans 18/26 semibold',
    className: 'font-heading text-lg font-semibold',
    sample: 'Giải cầu lông mở rộng Mỹ Lan',
  },
  {
    label: 'Body — Plus Jakarta Sans 16/26 regular',
    className: 'text-base',
    sample: 'Đăng ký trước ngày 15/03/2026 để nhận vé sớm.',
  },
  {
    label: 'Body nhỏ — Plus Jakarta Sans 14/22 regular',
    className: 'text-sm',
    sample: 'Còn 12 chỗ trống trong sự kiện này.',
  },
  {
    label: 'Label — Plus Jakarta Sans 12/16 semibold',
    className: 'text-xs font-semibold uppercase tracking-wider',
    sample: 'Điểm gắn kết',
  },
]

/**
 * Trang QA design system — chỉ dành cho development (/dev/ui).
 * Không đặt trong navigation production.
 */
export function DevUiPage() {
  const { toast } = useToast()
  const {
    user,
    isAuthenticated,
    loginWithMicrosoftMock,
    resetMockSession,
    setOnboardingCompletedMock,
  } = useAuth()
  const [switchOn, setSwitchOn] = useState(true)
  const [sheetOpen, setSheetOpen] = useState(false)

  return (
    <div className="min-h-dvh bg-background">
      <PageContainer>
        <div className="flex flex-col gap-10 pb-20">
          <header>
            <h1 className="font-heading text-3xl font-bold text-navy">
              Mỹ Lan Connect — Design System Preview
            </h1>
            <p className="mt-2 text-sm text-text-muted">
              Trang nội bộ kiểm tra giao diện. Không dành cho người dùng cuối.
            </p>
          </header>

          <Section title="Brand colors">
            {COLOR_TOKENS.map((token) => (
              <div key={token.name} className="w-40">
                <div
                  className="h-16 rounded-md border border-border"
                  style={{ backgroundColor: token.css }}
                  aria-hidden="true"
                />
                <p className="mt-1 text-xs font-semibold text-text">{token.name}</p>
                <code className="text-[11px] text-text-muted">{token.css}</code>
              </div>
            ))}
          </Section>

          <Section title="Typography scale">
            <div className="flex w-full flex-col gap-3">
              {TYPE_SCALE.map((item) => (
                <div key={item.label}>
                  <p className="text-xs text-text-muted">{item.label}</p>
                  <p className={item.sample}>Sự kiện Team Building Mỹ Lan 2026</p>
                </div>
              ))}
            </div>
          </Section>

          <Section title="Buttons">
            <Button variant="primary">Đăng ký sự kiện</Button>
            <Button variant="secondary">Xem chi tiết</Button>
            <Button variant="ghost">Bỏ qua</Button>
            <Button variant="danger">Hủy vé</Button>
            <Button variant="primary" size="sm">
              Nhỏ
            </Button>
            <Button variant="primary" size="lg">
              Lớn
            </Button>
            <Button variant="primary" disabled>
              Vô hiệu hóa
            </Button>
            <Button variant="primary" loading>
              Đang xử lý
            </Button>
            <IconButton label="Thông báo" icon={<Bell aria-hidden="true" className="size-5" />} />
            <IconButton
              label="Tìm kiếm"
              icon={<Search aria-hidden="true" className="size-5" />}
              variant="secondary"
            />
          </Section>

          <Section title="Inputs">
            <div className="w-full max-w-sm">
              <Input
                label="Mã nhân viên"
                placeholder="VD: ML-2026-0188"
                hint="Nhập mã in trên thẻ."
              />
            </div>
            <div className="w-full max-w-sm">
              <Input
                label="Email công việc"
                placeholder="ten@mylan.vn"
                error="Email không hợp lệ."
              />
            </div>
            <div className="w-full max-w-sm">
              <Input label="Ô nhập vô hiệu" placeholder="Không sửa được" disabled />
            </div>
            <div className="w-full max-w-sm">
              <Textarea label="Lời nhắn cảm ơn" placeholder="Cảm ơn bạn đã hỗ trợ tuần qua…" />
            </div>
          </Section>

          <Section title="Select">
            <div className="w-full max-w-sm">
              <Select
                label="Danh mục sự kiện"
                placeholder="Chọn danh mục"
                options={[
                  { value: 'sport', label: 'Thể thao' },
                  { value: 'culture', label: 'Văn hóa' },
                  { value: 'volunteer', label: 'Tình nguyện' },
                ]}
              />
            </div>
          </Section>

          <Section title="Checkbox & Switch">
            <Checkbox label="Nhận thông báo sự kiện qua email" defaultChecked />
            <Checkbox
              label="Tham gia danh sách chờ tự động"
              description="Sự kiện hết chỗ sẽ tự xếp hàng."
            />
            <Checkbox label="Tùy chọn vô hiệu" disabled />
            <Switch
              label="Danh sách chờ tự động"
              checked={switchOn}
              onCheckedChange={setSwitchOn}
            />
          </Section>

          <Section title="Cards">
            <Card className="w-72">
              <h3 className="font-heading text-lg font-semibold">Thẻ cơ bản</h3>
              <p className="mt-1 text-sm text-text-muted">
                Nền trắng, viền ấm, đổ bóng nhẹ theo design system.
              </p>
            </Card>
            <Card interactive className="w-72">
              <h3 className="font-heading text-lg font-semibold">Thẻ tương tác</h3>
              <p className="mt-1 text-sm text-text-muted">Có hiệu ứng khi rê chuột.</p>
            </Card>
          </Section>

          <Section title="Badges">
            <Badge variant="primary">Sắp diễn ra</Badge>
            <Badge variant="success">Đã đăng ký</Badge>
            <Badge variant="warning">Danh sách chờ</Badge>
            <Badge variant="error">Đã hết chỗ</Badge>
            <Badge variant="info">Đang duyệt</Badge>
            <Badge variant="neutral">Bản nháp</Badge>
            <Badge variant="success">+30 Điểm gắn kết</Badge>
          </Section>

          <Section title="Avatar">
            <Avatar name="Nguyễn Minh Anh" size="sm" />
            <Avatar name="Nguyễn Minh Anh" size="md" />
            <Avatar name="Trần Văn B" size="lg" />
            <Avatar name="Lê Thị C" size="xl" />
          </Section>

          <Section title="Tabs">
            <div className="w-full">
              <Tabs
                ariaLabel="Loại sự kiện"
                items={[
                  {
                    id: 'upcoming',
                    label: 'Sắp tới',
                    content: <p className="text-sm">Danh sách sự kiện sắp diễn ra.</p>,
                  },
                  {
                    id: 'ongoing',
                    label: 'Đang diễn ra',
                    content: <p className="text-sm">Danh sách sự kiện đang diễn ra.</p>,
                  },
                  {
                    id: 'past',
                    label: 'Đã qua',
                    content: <p className="text-sm">Danh sách sự kiện đã kết thúc.</p>,
                  },
                ]}
              />
            </div>
          </Section>

          <Section title="Dialog & ResponsiveSheet">
            <Dialog>
              <DialogTrigger asChild>
                <Button variant="secondary">Mở dialog</Button>
              </DialogTrigger>
              <DialogContent
                title="Xác nhận đăng ký"
                description="Bạn có chắc chắn muốn đăng ký sự kiện này?"
              >
                <div className="flex justify-end gap-2">
                  <Button variant="ghost" size="sm">
                    Hủy
                  </Button>
                  <Button size="sm">Xác nhận</Button>
                </div>
              </DialogContent>
            </Dialog>
            <Button variant="secondary" onClick={() => setSheetOpen(true)}>
              Mở ResponsiveSheet
            </Button>
            <ResponsiveSheet
              open={sheetOpen}
              onOpenChange={setSheetOpen}
              title="Đăng ký sự kiện"
              description="Mobile hiện bottom sheet, desktop hiện modal giữa."
            >
              <div className="flex justify-end">
                <Button size="sm" onClick={() => setSheetOpen(false)}>
                  Xác nhận
                </Button>
              </div>
            </ResponsiveSheet>
          </Section>

          <Section title="Skeleton & Spinner">
            <div className="flex w-72 flex-col gap-3">
              <Skeleton variant="text" className="w-2/3" />
              <Skeleton variant="text" lines={3} />
              <Skeleton variant="block" className="h-24" />
              <Skeleton variant="circle" className="size-12" />
            </div>
            <div className="flex items-center gap-4">
              <Spinner size="sm" label="Đang tải nhỏ" />
              <Spinner size="md" label="Đang tải" />
              <Spinner size="lg" label="Đang tải lớn" />
            </div>
          </Section>

          <Section title="EmptyState & ErrorState">
            <div className="w-full max-w-lg">
              <EmptyState
                icon={<Calendar aria-hidden="true" className="size-10" />}
                title="Chưa có sự kiện nào"
                description="Bạn chưa tham gia sự kiện nào. Hãy khám phá sự kiện sắp diễn ra."
                action={<Button size="sm">Khám phá sự kiện</Button>}
              />
            </div>
            <div className="w-full max-w-lg">
              <ErrorState onRetry={() => toast('Đang thử lại…', { variant: 'info' })} />
            </div>
          </Section>

          <Section title="Toast">
            <Button onClick={() => toast('Gửi lời cảm ơn thành công!', { variant: 'success' })}>
              Thông báo thành công
            </Button>
            <Button
              variant="secondary"
              onClick={() => toast('Có 3 thông báo mới.', { variant: 'info' })}
            >
              Thông báo thông tin
            </Button>
            <Button
              variant="danger"
              onClick={() => toast('Không thể hủy vé sau giờ giới nghiêm.', { variant: 'error' })}
            >
              Thông báo lỗi
            </Button>
          </Section>

          <Section title="Accessibility helpers">
            <Button variant="secondary">
              Nút có <VisuallyHidden>nội dung ẩn cho screen reader</VisuallyHidden> thị giác
            </Button>
          </Section>

          <Section title="Auth controls (development only)">
            <div className="w-full max-w-lg rounded-md border border-dashed border-navy/40 bg-navy/5 p-4">
              <p className="mb-3 text-xs text-text-muted">
                Trạng thái hiện tại:{' '}
                <strong className="text-text">
                  {!isAuthenticated
                    ? 'Chưa đăng nhập'
                    : user?.completedOnboarding
                      ? 'Đã đăng nhập, đã onboarding'
                      : 'Đã đăng nhập, chưa onboarding'}
                </strong>
                {user && ` — ${user.fullName} (${user.roles.join(', ')})`}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button
                  size="sm"
                  variant="secondary"
                  onClick={() => {
                    void loginWithMicrosoftMock().then(() => {
                      toast('Đã đăng nhập employee mock', { variant: 'success' })
                    })
                  }}
                >
                  Đăng nhập employee mock
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setOnboardingCompletedMock(true)
                    toast('Đã đánh dấu onboarding HOÀN THÀNH', { variant: 'info' })
                  }}
                >
                  Onboarding: hoàn thành
                </Button>
                <Button
                  size="sm"
                  variant="ghost"
                  onClick={() => {
                    setOnboardingCompletedMock(false)
                    toast('Đã đánh dấu onboarding CHƯA hoàn thành', { variant: 'info' })
                  }}
                >
                  Onboarding: chưa hoàn thành
                </Button>
                <Button
                  size="sm"
                  variant="danger"
                  onClick={() => {
                    resetMockSession()
                    toast('Đã reset session mock', { variant: 'info' })
                  }}
                >
                  Reset session
                </Button>
              </div>
            </div>
          </Section>

          <Section title="Employee shell preview">
            <div className="h-64 w-full overflow-hidden rounded-lg border border-border bg-surface">
              <div className="flex h-full">
                <div className="hidden w-44 flex-col gap-1 border-r border-border p-3 md:flex">
                  <span className="mb-2 px-2 font-heading text-sm font-bold text-navy">
                    Mỹ Lan Connect
                  </span>
                  <span className="rounded-sm bg-primary/10 px-2 py-1.5 text-xs font-semibold text-primary-strong">
                    Trang chủ
                  </span>
                  <span className="px-2 py-1.5 text-xs text-text-muted">Sự kiện</span>
                  <span className="px-2 py-1.5 text-xs text-text-muted">Lịch của tôi</span>
                  <span className="px-2 py-1.5 text-xs text-text-muted">Cộng đồng</span>
                </div>
                <div className="flex flex-1 flex-col">
                  <div className="flex h-10 items-center justify-between border-b border-border px-4">
                    <span className="text-xs font-bold text-navy">Mỹ Lan Connect</span>
                    <span className="flex gap-2">
                      <Search aria-hidden="true" className="size-3.5 text-text-muted" />
                      <Bell aria-hidden="true" className="size-3.5 text-text-muted" />
                    </span>
                  </div>
                  <div className="flex flex-1 items-center justify-center text-xs text-text-muted">
                    Nội dung trang chủ
                  </div>
                  <div className="flex h-12 items-center justify-around border-t border-border md:hidden">
                    <User aria-hidden="true" className="size-4 text-primary-strong" />
                    <Calendar aria-hidden="true" className="size-4 text-text-muted" />
                    <Heart aria-hidden="true" className="size-4 text-text-muted" />
                  </div>
                </div>
              </div>
            </div>
          </Section>

          <Section title="Admin shell preview">
            <div className="h-64 w-full overflow-hidden rounded-lg border border-border bg-surface">
              <div className="flex h-full">
                <div className="hidden w-44 flex-col gap-1 border-r border-border p-3 md:flex">
                  <span className="mb-2 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold uppercase text-primary-strong">
                    Quản trị HR
                  </span>
                  <span className="rounded-sm bg-primary px-2 py-1.5 text-xs font-semibold text-white">
                    Tổng quan
                  </span>
                  <span className="px-2 py-1.5 text-xs text-text-muted">Sự kiện</span>
                  <span className="px-2 py-1.5 text-xs text-text-muted">Phê duyệt</span>
                </div>
                <div className="flex flex-1 flex-col">
                  <div className="flex h-10 items-center justify-between border-b border-border px-4">
                    <span className="text-xs text-text-muted">Quản trị › Tổng quan</span>
                    <span className="rounded-sm bg-primary px-2 py-1 text-[11px] font-semibold text-white">
                      + Tạo mới
                    </span>
                  </div>
                  <div className="flex flex-1 items-center justify-center text-xs text-text-muted">
                    Bảng chỉ số tổng quan
                  </div>
                </div>
              </div>
            </div>
          </Section>

          <p className="border-t border-border pt-4 text-xs text-text-muted">
            EmployeeLayout và AdminLayout thật có thể xem tại các route bất kỳ trong ứng dụng.
          </p>
        </div>
      </PageContainer>
    </div>
  )
}
