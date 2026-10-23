import { Check, Clock3, X } from 'lucide-react'
import { useEffect, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { loadApprovals, updateApproval, type ApprovalStatus } from './admin-storage'
import { getApiApprovals, updateApiApproval } from './admin-api-service'
import { isApiMode } from '@/lib/api-client'

const LABEL = { CLUB: 'Thành lập CLB', BUDGET: 'Kinh phí', CONTENT: 'Truyền thông' } as const
export function AdminApprovalsPage() {
  const [items, setItems] = useState(loadApprovals)
  const [loading, setLoading] = useState(isApiMode())
  const [filter, setFilter] = useState<ApprovalStatus | 'ALL'>('PENDING')
  const visible = items.filter((item) => filter === 'ALL' || item.status === filter)
  useEffect(() => {
    if (isApiMode())
      void getApiApprovals()
        .then(setItems)
        .finally(() => setLoading(false))
  }, [])
  const decide = (id: string, status: ApprovalStatus) => {
    if (isApiMode())
      void updateApiApproval(id, status)
        .then(() => getApiApprovals())
        .then(setItems)
    else setItems(updateApproval(id, status))
  }
  return (
    <div className="space-y-5">
      <header>
        <h1 className="text-3xl font-bold text-navy">Phê duyệt yêu cầu</h1>
        <p className="mt-2 text-sm text-text-muted">
          Xử lý minh bạch các đề xuất CLB, kinh phí và nội dung truyền thông.
        </p>
      </header>
      <div className="flex gap-2 overflow-x-auto">
        {(
          [
            ['PENDING', 'Chờ duyệt'],
            ['APPROVED', 'Đã duyệt'],
            ['REJECTED', 'Đã từ chối'],
            ['ALL', 'Tất cả'],
          ] as const
        ).map(([value, label]) => (
          <button
            key={value}
            onClick={() => setFilter(value)}
            aria-pressed={filter === value}
            className={`rounded-full px-4 py-2 text-sm font-bold ${filter === value ? 'bg-primary text-white' : 'bg-surface text-text-muted'}`}
          >
            {label}
          </button>
        ))}
      </div>
      <div className="space-y-3">
        {loading && <Card className="py-12 text-center text-text-muted">Đang tải yêu cầu…</Card>}
        {visible.length === 0 && (
          <Card className="py-12 text-center text-text-muted">
            Không có yêu cầu trong nhóm này.
          </Card>
        )}
        {visible.map((item) => (
          <Card key={item.id} className="p-5">
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
              <div>
                <div className="flex flex-wrap gap-2">
                  <Badge variant="info">{LABEL[item.type]}</Badge>
                  <Badge
                    variant={
                      item.status === 'PENDING'
                        ? 'warning'
                        : item.status === 'APPROVED'
                          ? 'success'
                          : 'error'
                    }
                  >
                    {item.status === 'PENDING'
                      ? 'Chờ duyệt'
                      : item.status === 'APPROVED'
                        ? 'Đã duyệt'
                        : 'Đã từ chối'}
                  </Badge>
                </div>
                <h2 className="mt-3 text-lg font-bold text-navy">{item.title}</h2>
                <p className="mt-1 text-sm text-text-muted">{item.requester}</p>
                <p className="mt-3 text-sm">{item.detail}</p>
                <p className="mt-3 flex items-center gap-1 text-xs text-text-muted">
                  <Clock3 className="size-3" />
                  Gửi ngày 24/09/2026
                </p>
              </div>
              {item.status === 'PENDING' && (
                <div className="flex gap-2">
                  <button
                    onClick={() => decide(item.id, 'REJECTED')}
                    className="inline-flex items-center gap-1 rounded-lg border border-error px-4 py-2 text-sm font-bold text-error"
                  >
                    <X className="size-4" />
                    Từ chối
                  </button>
                  <button
                    onClick={() => decide(item.id, 'APPROVED')}
                    className="inline-flex items-center gap-1 rounded-lg bg-teal px-4 py-2 text-sm font-bold text-white"
                  >
                    <Check className="size-4" />
                    Duyệt
                  </button>
                </div>
              )}
            </div>
          </Card>
        ))}
      </div>
    </div>
  )
}
