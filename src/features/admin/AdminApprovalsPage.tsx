import { Check, Clock3, X } from 'lucide-react'
import { useCallback, useEffect, useRef, useState } from 'react'
import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { formatShortDate } from '@/features/events/event-format'
import {
  loadApprovals,
  updateApproval,
  type ApprovalItem,
  type ApprovalStatus,
} from './admin-storage'
import { getApiApprovals, updateApiApproval } from './admin-api-service'
import { isApiMode } from '@/lib/api-client'

const LABEL = { CLUB: 'Thành lập CLB', BUDGET: 'Kinh phí', CONTENT: 'Truyền thông' } as const
export function AdminApprovalsPage() {
  const apiMode = isApiMode()
  const [items, setItems] = useState<ApprovalItem[]>(() => (apiMode ? [] : loadApprovals()))
  const [loading, setLoading] = useState(apiMode)
  const [error, setError] = useState('')
  const [decidingId, setDecidingId] = useState<string | null>(null)
  const [filter, setFilter] = useState<ApprovalStatus | 'ALL'>('PENDING')
  const visible = items.filter((item) => filter === 'ALL' || item.status === filter)
  const requestRef = useRef(0)

  const fetchApprovals = useCallback(() => {
    const requestId = ++requestRef.current
    return getApiApprovals().then(
      (data) => ({ requestId, data }),
      (error: unknown) => ({ requestId, error }),
    )
  }, [])

  const applyResult = useCallback(
    (result: { requestId: number; data?: ApprovalItem[]; error?: unknown }) => {
      if (requestRef.current !== result.requestId) return
      if (result.data) {
        setItems(result.data)
        setError('')
      } else {
        setError(
          result.error instanceof Error
            ? result.error.message
            : 'Không tải được danh sách yêu cầu phê duyệt.',
        )
        setItems([])
      }
      setLoading(false)
    },
    [],
  )

  useEffect(() => {
    if (!apiMode) return
    void fetchApprovals().then(applyResult)
    return () => {
      // Vô hiệu hóa request đang bay khi unmount để không set state sau đó.
      requestRef.current += 1
    }
  }, [apiMode, fetchApprovals, applyResult])

  const retry = () => {
    setLoading(true)
    setError('')
    void fetchApprovals().then(applyResult)
  }

  const decide = async (id: string, status: ApprovalStatus) => {
    if (!apiMode) {
      setItems(updateApproval(id, status))
      return
    }
    setError('')
    setDecidingId(id)
    try {
      await updateApiApproval(id, status)
      setItems(await getApiApprovals())
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Không thể cập nhật yêu cầu này.')
    } finally {
      setDecidingId(null)
    }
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
        {!loading && error && (
          <Card className="space-y-3 py-12 text-center">
            <p role="alert" className="text-sm text-error">
              {error}
            </p>
            <button
              onClick={retry}
              className="rounded-lg border border-border px-4 py-2 text-sm font-bold text-navy"
            >
              Thử lại
            </button>
          </Card>
        )}
        {!loading && !error && visible.length === 0 && (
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
                  Gửi ngày {formatShortDate(item.createdAt)}
                </p>
              </div>
              {item.status === 'PENDING' && (
                <div className="flex gap-2">
                  <button
                    onClick={() => void decide(item.id, 'REJECTED')}
                    disabled={decidingId === item.id}
                    className="inline-flex items-center gap-1 rounded-lg border border-error px-4 py-2 text-sm font-bold text-error disabled:opacity-60"
                  >
                    <X className="size-4" />
                    Từ chối
                  </button>
                  <button
                    onClick={() => void decide(item.id, 'APPROVED')}
                    disabled={decidingId === item.id}
                    className="inline-flex items-center gap-1 rounded-lg bg-teal px-4 py-2 text-sm font-bold text-white disabled:opacity-60"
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
