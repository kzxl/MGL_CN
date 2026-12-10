import { useMemo, useState } from 'react'
import { Sparkles } from 'lucide-react'

import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent } from '@/components/ui/Dialog'
import { useToast } from '@/components/ui/toast-context'
import { useAuth } from '@/features/auth/AuthContext'
import { useSendAppreciation } from '@/features/engagement/engagement-query'
import { useColleagues } from '@/features/profile/colleague-query'
import type { Colleague } from '@/features/profile/colleague-service'

export interface SendAppreciationDialogProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  initialRecipient?: Colleague | null
}

/**
 * Hộp thoại gửi lời cảm ơn đồng nghiệp dùng chung (Trang chủ, Cộng đồng, Hồ sơ).
 * Mở trực tiếp dạng popup không cần điều hướng sang trang cá nhân.
 */
export function SendAppreciationDialog({
  open,
  onOpenChange,
  initialRecipient = null,
}: SendAppreciationDialogProps) {
  const { user } = useAuth()
  const { toast } = useToast()
  const colleaguesQuery = useColleagues()
  const sendAppreciation = useSendAppreciation()

  const [colleagueFilter, setColleagueFilter] = useState('')
  const [recipient, setRecipient] = useState<Colleague | null>(initialRecipient)
  const [value, setValue] = useState('Tận tâm & Hợp tác')
  const [message, setMessage] = useState('')

  const recipientOptions = useMemo(() => {
    const all = (colleaguesQuery.data ?? []).filter((item) => item.id !== user?.employeeId)
    const keyword = colleagueFilter.trim().toLowerCase()
    if (!keyword) return all.slice(0, 60)
    return all
      .filter((item) =>
        `${item.name} ${item.id} ${item.department ?? ''}`.toLowerCase().includes(keyword),
      )
      .slice(0, 60)
  }, [colleaguesQuery.data, colleagueFilter, user?.employeeId])

  const effectiveRecipient = useMemo(() => {
    if (recipient && recipientOptions.some((item) => item.id === recipient.id)) return recipient
    return recipientOptions[0] ?? null
  }, [recipient, recipientOptions])

  if (!user) return null

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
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
                  onOpenChange(false)
                  toast(`Đã gửi lời cảm ơn đến ${effectiveRecipient.name}.`, {
                    variant: 'success',
                  })
                },
                onError: (err) => {
                  toast(
                    err instanceof Error ? err.message : 'Không thể gửi lời cảm ơn lúc này.',
                    { variant: 'error' },
                  )
                },
              },
            )
          }}
        >
          <div>
            <label
              className="mb-1 block text-sm font-bold text-navy"
              htmlFor="quick-thanks-search"
            >
              Tìm đồng nghiệp
            </label>
            <input
              id="quick-thanks-search"
              type="search"
              value={colleagueFilter}
              onChange={(event) => setColleagueFilter(event.target.value)}
              className="field-control"
              placeholder="Nhập tên, mã nhân viên hoặc phòng ban…"
              autoComplete="off"
            />
          </div>
          <div>
            <label
              className="mb-1 block text-sm font-bold text-navy"
              htmlFor="quick-thanks-recipient"
            >
              Người nhận <span className="text-error">*</span>
            </label>
            <select
              id="quick-thanks-recipient"
              value={effectiveRecipient?.id ?? ''}
              onChange={(event) => {
                const next = recipientOptions.find((item) => item.id === event.target.value)
                setRecipient(next ?? null)
              }}
              className="field-control"
            >
              {recipientOptions.length === 0 && (
                <option value="">
                  {colleaguesQuery.isLoading ? 'Đang tải danh bạ…' : 'Không tìm thấy đồng nghiệp'}
                </option>
              )}
              {recipientOptions.map((item) => (
                <option key={item.id} value={item.id}>
                  {item.name} · {item.id}
                  {item.department ? ` · ${item.department}` : ''}
                </option>
              ))}
            </select>
          </div>
          <div>
            <label
              className="mb-1 block text-sm font-bold text-navy"
              htmlFor="quick-thanks-value"
            >
              Giá trị ghi nhận
            </label>
            <select
              id="quick-thanks-value"
              value={value}
              onChange={(event) => setValue(event.target.value)}
              className="field-control"
            >
              <option>Tận tâm &amp; Hợp tác</option>
              <option>Sáng tạo bứt phá</option>
              <option>Truyền cảm hứng</option>
              <option>Phụng sự cộng đồng</option>
            </select>
          </div>
          <div>
            <label
              className="mb-1 block text-sm font-bold text-navy"
              htmlFor="quick-thanks-message"
            >
              Lời nhắn <span className="text-error">*</span>
            </label>
            <textarea
              id="quick-thanks-message"
              required
              rows={4}
              maxLength={500}
              value={message}
              onChange={(event) => setMessage(event.target.value)}
              className="field-control resize-none"
              placeholder="Chia sẻ điều bạn trân trọng ở đồng nghiệp…"
            />
          </div>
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
  )
}
