import { useState } from 'react'
import type { ReactNode } from 'react'
import { CheckCircle2, ChevronLeft, Lightbulb, Users } from 'lucide-react'
import { Link } from 'react-router-dom'

import { Button } from '@/components/ui/Button'
import { useToast } from '@/components/ui/toast-context'
import { useAuth } from '@/features/auth/AuthContext'
import { useSubmitClubProposal } from '@/features/clubs/club-query'
import { CLUB_CATEGORY_LABELS } from '@/features/clubs/mock-clubs-data'

export function ClubProposalPage() {
  const { user } = useAuth()
  const { toast } = useToast()
  const proposal = useSubmitClubProposal()
  const [submitted, setSubmitted] = useState(false)
  const [name, setName] = useState('')
  const [purpose, setPurpose] = useState('')
  const [activities, setActivities] = useState('')
  const [expectedMembers, setExpectedMembers] = useState('5')
  const [category, setCategory] = useState<string>('LIFESTYLE')
  const [customCategory, setCustomCategory] = useState('')
  const [error, setError] = useState('')

  if (!user) return null

  if (submitted) {
    return (
      <section className="mx-auto max-w-2xl rounded-xl border border-teal/30 bg-surface p-8 text-center shadow-card sm:p-12">
        <CheckCircle2 aria-hidden="true" className="mx-auto size-14 text-teal" />
        <h1 className="mt-4 font-heading text-2xl font-bold text-navy">
          Đã gửi đề xuất thành lập CLB
        </h1>
        <p className="mx-auto mt-3 max-w-lg text-sm leading-relaxed text-text-muted">
          Ban Văn hóa Doanh nghiệp sẽ xem xét mục tiêu, số thành viên quan tâm và phản hồi trong
          vòng 5 ngày làm việc.
        </p>
        <Link
          to="/clubs"
          className="mt-6 inline-flex min-h-11 items-center rounded-lg bg-primary px-5 text-sm font-bold text-white"
        >
          Quay lại khám phá CLB
        </Link>
      </section>
    )
  }

  return (
    <div className="mx-auto flex max-w-3xl flex-col gap-5">
      <Link
        to="/clubs"
        className="inline-flex w-fit items-center gap-1 text-sm font-semibold text-text-muted hover:text-primary-strong"
      >
        <ChevronLeft aria-hidden="true" className="size-4" /> Khám phá câu lạc bộ
      </Link>
      <header className="rounded-xl bg-gradient-to-br from-navy to-[#526b91] p-6 text-white shadow-card sm:p-8">
        <Lightbulb aria-hidden="true" className="size-8 text-gold" />
        <h1 className="mt-3 font-heading text-3xl font-bold">Đề xuất thành lập CLB mới</h1>
        <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/80">
          Biến một sở thích chung thành không gian kết nối bền vững cho đồng nghiệp Mỹ Lan.
        </p>
      </header>
      <form
        className="space-y-5 rounded-xl border border-border bg-surface p-5 shadow-card sm:p-7"
        onSubmit={(event) => {
          event.preventDefault()
          setError('')
          if (name.trim().length < 3) {
            setError('Tên câu lạc bộ phải có ít nhất 3 ký tự.')
            return
          }
          if (purpose.trim().length < 10) {
            setError('Mục tiêu và giá trị mang lại phải có ít nhất 10 ký tự.')
            return
          }
          if (activities.trim().length < 10) {
            setError('Hoạt động dự kiến phải có ít nhất 10 ký tự.')
            return
          }
          const members = Number(expectedMembers)
          if (!Number.isInteger(members) || members < 5 || members > 500) {
            setError('Số thành viên quan tâm phải từ 5 đến 500.')
            return
          }
          const resolvedCategory = category === 'OTHER' ? customCategory.trim() : category
          if (category === 'OTHER' && resolvedCategory.length < 2) {
            setError('Vui lòng nhập tên nhóm hoạt động khác (tối thiểu 2 ký tự).')
            return
          }
          proposal.mutate(
            {
              name: name.trim(),
              purpose: purpose.trim(),
              activities: activities.trim(),
              expectedMembers: members,
              category: resolvedCategory,
              proposerName: user.fullName,
            },
            {
              onSuccess: () => setSubmitted(true),
              onError: (caught) => {
                const message =
                  caught instanceof Error
                    ? caught.message
                    : 'Không thể gửi đề xuất. Vui lòng thử lại.'
                setError(message)
                toast(message, { variant: 'error' })
              },
            },
          )
        }}
      >
        <Field label="Tên câu lạc bộ đề xuất" id="proposal-name" required>
          <input
            id="proposal-name"
            required
            maxLength={80}
            value={name}
            onChange={(event) => setName(event.target.value)}
            placeholder="Ví dụ: CLB Cờ vua Mỹ Lan"
            className="field-control"
          />
        </Field>
        <Field label="Mục tiêu và giá trị mang lại" id="proposal-purpose" required>
          <textarea
            id="proposal-purpose"
            required
            rows={4}
            maxLength={800}
            value={purpose}
            onChange={(event) => setPurpose(event.target.value)}
            placeholder="CLB giúp thành viên kết nối và phát triển điều gì?"
            className="field-control resize-none"
          />
        </Field>
        <Field label="Hoạt động dự kiến" id="proposal-activities" required>
          <textarea
            id="proposal-activities"
            required
            rows={4}
            maxLength={800}
            value={activities}
            onChange={(event) => setActivities(event.target.value)}
            placeholder="Mô tả lịch sinh hoạt và các hoạt động chính…"
            className="field-control resize-none"
          />
        </Field>
        <Field label="Nhóm hoạt động" id="proposal-category" required>
          <select
            id="proposal-category"
            value={category}
            onChange={(event) => setCategory(event.target.value)}
            className="field-control"
          >
            {Object.entries(CLUB_CATEGORY_LABELS).map(([value, label]) => (
              <option key={value} value={value}>
                {label}
              </option>
            ))}
            <option value="OTHER">Khác (tự nhập nhóm hoạt động)…</option>
          </select>
          {category === 'OTHER' && (
            <input
              id="proposal-custom-category"
              required
              maxLength={60}
              value={customCategory}
              onChange={(event) => setCustomCategory(event.target.value)}
              placeholder="Ví dụ: Công nghệ & AI, E-Sports, Gia đình & Trẻ em…"
              className="field-control mt-2.5"
            />
          )}
        </Field>
        <Field label="Số thành viên quan tâm ban đầu" id="proposal-members" required>
          <div className="relative">
            <Users
              aria-hidden="true"
              className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted"
            />
            <input
              id="proposal-members"
              required
              type="number"
              min="5"
              max="500"
              value={expectedMembers}
              onChange={(event) => setExpectedMembers(event.target.value)}
              className="field-control pl-10"
            />
          </div>
        </Field>
        <div className="rounded-lg bg-background p-4 text-sm text-text-muted">
          <strong className="text-navy">Người đề xuất:</strong> {user.fullName} · {user.department}
        </div>
        {error && (
          <p role="alert" className="rounded-lg bg-error/5 p-3 text-sm font-semibold text-error">
            {error}
          </p>
        )}
        <Button
          type="submit"
          fullWidth
          loading={proposal.isPending}
          disabled={
            !name.trim() ||
            !purpose.trim() ||
            !activities.trim() ||
            Number(expectedMembers) < 5 ||
            (category === 'OTHER' && customCategory.trim().length < 2)
          }
        >
          Gửi đề xuất đến Ban Văn hóa Doanh nghiệp
        </Button>
      </form>
    </div>
  )
}

function Field({
  label,
  id,
  required,
  children,
}: {
  label: string
  id: string
  required?: boolean
  children: ReactNode
}) {
  return (
    <div>
      <label htmlFor={id} className="mb-2 block text-sm font-bold text-navy">
        {label}
        {required && (
          <span className="ml-0.5 text-error" aria-hidden="true">
            *
          </span>
        )}
      </label>
      {children}
    </div>
  )
}
