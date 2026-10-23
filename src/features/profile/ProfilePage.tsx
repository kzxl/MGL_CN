import { useState } from 'react'
import type { ReactNode } from 'react'
import {
  Award,
  Building2,
  CalendarDays,
  Heart,
  MapPin,
  Medal,
  QrCode,
  Sparkles,
  Users,
} from 'lucide-react'
import { Link } from 'react-router-dom'

import { Avatar } from '@/components/ui/Avatar'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent } from '@/components/ui/Dialog'
import { Skeleton } from '@/components/ui/Skeleton'
import { useToast } from '@/components/ui/toast-context'
import { useAuth } from '@/features/auth/AuthContext'
import { useClubs } from '@/features/clubs/club-query'
import { useAppreciations, useSendAppreciation } from '@/features/engagement/engagement-query'
import { useMyRegistrations } from '@/features/events/registration/registration-query'
import { useColleagues } from '@/features/profile/colleague-query'
import type { Colleague } from '@/features/profile/colleague-service'

export function ProfilePage() {
  const { user } = useAuth()
  const { toast } = useToast()
  const [dialogOpen, setDialogOpen] = useState(false)
  const [recipient, setRecipient] = useState<Colleague | null>(null)
  const [colleagueFilter, setColleagueFilter] = useState('')
  const [value, setValue] = useState('Tận tâm & Hợp tác')
  const [message, setMessage] = useState('')
  const colleaguesQuery = useColleagues(colleagueFilter)
  const colleagues = colleaguesQuery.data ?? []
  const effectiveRecipient = recipient ?? colleagues[0] ?? null
  const recipientOptions =
    effectiveRecipient && !colleagues.some((item) => item.id === effectiveRecipient.id)
      ? [effectiveRecipient, ...colleagues]
      : colleagues
  const registrations = useMyRegistrations(user?.employeeId)
  const clubs = useClubs({ q: '', category: '', joinedOnly: true })
  const appreciations = useAppreciations(user?.employeeId ?? '')
  const sendAppreciation = useSendAppreciation()

  if (!user) return null

  const activeRegistrations =
    registrations.data?.filter((item) => item.status !== 'CANCELLED').length ?? 0

  return (
    <div className="flex flex-col gap-6">
      <section className="overflow-hidden rounded-xl border border-border bg-surface shadow-card">
        <div className="relative h-36 bg-gradient-to-r from-[#48698d] via-navy to-teal sm:h-44">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-[radial-gradient(circle_at_70%_20%,rgba(255,255,255,0.2),transparent_35%)]"
          />
          <span className="absolute right-4 top-4 rounded-full bg-navy/50 px-3 py-1.5 text-xs font-semibold text-white">
            <MapPin aria-hidden="true" className="mr-1 inline size-3.5" /> Khuôn viên xanh Long Đức
          </span>
        </div>
        <div className="relative px-5 pb-6 sm:px-7">
          <Avatar
            name={user.fullName}
            src={user.avatarUrl}
            size="xl"
            className="-mt-10 ring-4 ring-surface sm:-mt-12"
          />
          <div className="mt-3 flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <div className="flex flex-wrap items-center gap-2">
                <h1 className="font-heading text-3xl font-bold text-navy">{user.fullName}</h1>
                <span className="rounded-full bg-primary/10 px-2.5 py-1 text-xs font-bold text-primary-strong">
                  {user.employeeId}
                </span>
              </div>
              <p className="mt-1 text-base font-semibold text-primary-strong">{user.jobTitle}</p>
              <p className="mt-2 flex items-center gap-1.5 text-sm text-text-muted">
                <Building2 aria-hidden="true" className="size-4" /> {user.department} · 4 năm gắn bó
              </p>
            </div>
            <Button onClick={() => setDialogOpen(true)}>
              <Heart aria-hidden="true" className="size-4" /> Gửi lời cảm ơn
            </Button>
          </div>
          <blockquote className="mt-5 rounded-lg bg-background p-4 text-sm italic leading-relaxed text-text-muted">
            “Nơi mỗi dòng thiết kế đều ươm mầm cho lòng trắc ẩn và tình thân phụng sự.”
          </blockquote>
          <div className="mt-5 grid grid-cols-2 gap-3 sm:grid-cols-4">
            <Stat
              value={activeRegistrations}
              label="Sự kiện & hoạt động"
              icon={<CalendarDays className="size-5" />}
            />
            <Stat
              value={clubs.data?.length ?? 0}
              label="Câu lạc bộ kết nối"
              icon={<Users className="size-5" />}
            />
            <Stat
              value={appreciations.data?.length ?? 0}
              label="Lời cảm ơn"
              icon={<Heart className="size-5" />}
            />
            <Stat value={450} label="Điểm gắn kết" icon={<Award className="size-5" />} />
          </div>
        </div>
      </section>

      <div className="grid items-start gap-6 lg:grid-cols-[minmax(0,1fr)_320px]">
        <div className="flex flex-col gap-6">
          <section className="rounded-xl border border-border bg-surface p-5 shadow-card sm:p-6">
            <h2 className="font-heading text-xl font-bold text-navy">
              Dấu mốc & Hành trình Mỹ Lan
            </h2>
            <div className="mt-5 space-y-4 border-l-2 border-border pl-5">
              {[
                ['10/2026', 'Trưởng ban điều phối giải chạy Mỹ Lan EcoRun Mùa 4'],
                ['06/2025', 'Đại sứ Đọc sách Tháng 6 – CLB Sách & Trà'],
                ['11/2024', 'Đóng góp 50 đầu sách cho Tủ sách Yêu thương'],
                ['03/2022', 'Gia nhập đại gia đình Mỹ Lan Group'],
              ].map(([date, title]) => (
                <div
                  key={title}
                  className="relative rounded-lg bg-background p-4 before:absolute before:-left-[27px] before:top-5 before:size-3 before:rounded-full before:border-2 before:border-surface before:bg-primary"
                >
                  <p className="text-xs font-bold text-primary-strong">{date}</p>
                  <p className="mt-1 text-sm font-bold text-navy">{title}</p>
                </div>
              ))}
            </div>
          </section>

          <section
            id="appreciations"
            className="rounded-xl border border-border bg-surface p-5 shadow-card sm:p-6"
          >
            <div className="flex items-center justify-between gap-3">
              <div>
                <h2 className="font-heading text-xl font-bold text-navy">
                  Bức tường Tri ân & Lời cảm ơn
                </h2>
                <p className="mt-1 text-sm text-text-muted">
                  Những lời cảm ơn từ đồng nghiệp trong hành trình Mỹ Lan.
                </p>
              </div>
              <Button size="sm" onClick={() => setDialogOpen(true)}>
                Gửi lời cảm ơn
              </Button>
            </div>
            {appreciations.isLoading && <Skeleton className="mt-5 h-40 rounded-lg" />}
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              {appreciations.data?.map((item) => (
                <article
                  key={item.id}
                  className="rounded-lg border border-primary/15 bg-primary/5 p-4"
                >
                  <Heart aria-hidden="true" className="size-5 fill-primary/15 text-primary" />
                  <p className="mt-3 text-sm italic leading-relaxed text-text-muted">
                    “{item.message}”
                  </p>
                  <div className="mt-4 flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-navy">{item.fromName}</span>
                    <span className="rounded-full bg-surface px-2 py-1 text-[10px] font-bold text-primary-strong">
                      {item.value}
                    </span>
                  </div>
                </article>
              ))}
            </div>
          </section>
        </div>

        <aside className="flex flex-col gap-4">
          <section className="rounded-xl border border-border bg-surface p-5 shadow-card">
            <Medal aria-hidden="true" className="size-7 text-gold" />
            <h2 className="mt-3 font-heading text-lg font-bold text-navy">Vinh danh đáng nhớ</h2>
            <ul className="mt-4 space-y-3 text-sm text-text-muted">
              <li>Sứ giả Văn hóa Mỹ Lan 2025</li>
              <li>Đại sứ Lan tỏa Tri thức</li>
              <li>Trái tim Xanh Duyên Hải</li>
            </ul>
          </section>
          <section className="rounded-xl border border-border bg-surface p-5 shadow-card">
            <h2 className="font-heading text-lg font-bold text-navy">Câu lạc bộ trực thuộc</h2>
            <div className="mt-4 space-y-3">
              {clubs.data?.map((club) => (
                <Link
                  key={club.id}
                  to={`/clubs/${club.id}`}
                  className="block rounded-lg bg-background p-3 text-sm font-bold text-navy hover:text-primary-strong"
                >
                  {club.name}
                </Link>
              ))}
            </div>
            <Link to="/clubs" className="mt-4 inline-flex text-sm font-bold text-primary-strong">
              Khám phá thêm CLB
            </Link>
          </section>
          <section className="rounded-xl bg-navy p-5 text-white">
            <QrCode aria-hidden="true" className="size-8 text-gold" />
            <p className="mt-3 text-xs uppercase tracking-wide text-white/70">
              Danh thiếp số Mỹ Lan
            </p>
            <p className="mt-1 font-heading text-xl font-bold">{user.fullName}</p>
            <p className="text-sm text-white/75">
              {user.employeeId} · {user.site}
            </p>
          </section>
        </aside>
      </div>

      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent
          title="Gửi lời cảm ơn"
          description="Ghi nhận một đồng nghiệp bằng lời nhắn chân thành và giá trị văn hóa phù hợp."
        >
          <form
            className="space-y-4"
            onSubmit={(event) => {
              event.preventDefault()
              if (!effectiveRecipient || !message.trim()) return
              sendAppreciation.mutate(
                {
                  fromName: user.fullName,
                  toEmployeeId: effectiveRecipient.id,
                  toName: effectiveRecipient.name,
                  message: message.trim(),
                  value,
                },
                {
                  onSuccess: () => {
                    setMessage('')
                    setColleagueFilter('')
                    setDialogOpen(false)
                    toast(`Đã gửi lời cảm ơn đến ${effectiveRecipient.name}.`, {
                      variant: 'success',
                    })
                  },
                },
              )
            }}
          >
            <label className="block text-sm font-bold text-navy" htmlFor="thanks-colleague-search">
              Tìm đồng nghiệp
            </label>
            <input
              id="thanks-colleague-search"
              type="search"
              value={colleagueFilter}
              onChange={(event) => setColleagueFilter(event.target.value)}
              className="field-control"
              placeholder="Nhập tên, mã nhân viên hoặc phòng ban…"
              autoComplete="off"
            />
            <label className="block text-sm font-bold text-navy" htmlFor="thanks-recipient">
              Người nhận
            </label>
            <select
              id="thanks-recipient"
              value={effectiveRecipient?.id ?? ''}
              onChange={(event) => {
                const next = recipientOptions.find((item) => item.id === event.target.value)
                setRecipient(next ?? null)
              }}
              className="field-control"
            >
              {recipientOptions.length === 0 && <option value="">Đang tải danh bạ…</option>}
              {recipientOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · {item.id}
                  {item.department ? ` · ${item.department}` : ''}
                </option>
              ))}
            </select>
            <label className="block text-sm font-bold text-navy" htmlFor="thanks-value">
              Giá trị ghi nhận
            </label>
            <select
              id="thanks-value"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              className="field-control"
            >
              <option>Tận tâm & Hợp tác</option>
              <option>Sáng tạo bứt phá</option>
              <option>Truyền cảm hứng</option>
              <option>Phụng sự cộng đồng</option>
            </select>
            <label className="block text-sm font-bold text-navy" htmlFor="thanks-message">
              Lời nhắn
            </label>
            <textarea
              id="thanks-message"
              required
              rows={5}
              maxLength={500}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              className="field-control resize-none"
              placeholder="Chia sẻ điều bạn trân trọng ở đồng nghiệp…"
            />
            <Button
              type="submit"
              fullWidth
              loading={sendAppreciation.isPending}
              disabled={!message.trim() || !effectiveRecipient}
            >
              <Sparkles aria-hidden="true" className="size-4" /> Gửi lời cảm ơn
            </Button>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  )
}

function Stat({ value, label, icon }: { value: number; label: string; icon: ReactNode }) {
  return (
    <div className="rounded-lg bg-background p-4">
      <span className="text-primary">{icon}</span>
      <p className="mt-2 font-heading text-2xl font-bold text-navy">
        {String(value).padStart(2, '0')}
      </p>
      <p className="text-xs text-text-muted">{label}</p>
    </div>
  )
}
