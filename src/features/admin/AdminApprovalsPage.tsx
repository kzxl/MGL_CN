import { ArrowRight, Check, Clock3, Eye, FileText, Filter, User, Users, X } from 'lucide-react'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { Link } from 'react-router-dom'
import { useQueryClient } from '@tanstack/react-query'
import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { Dialog, DialogContent } from '@/components/ui/Dialog'
import { Select } from '@/components/ui/Select'
import { Textarea } from '@/components/ui/Textarea'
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

interface FoundingMember {
  name: string
  role?: string
  department?: string
  employeeId?: string
}

interface ParsedClubPayload {
  name?: string
  purpose?: string
  activities?: string
  expectedMembers?: number
  category?: string
  proposerUserId?: string
  foundingMembers?: FoundingMember[]
}

export function AdminApprovalsPage() {
  const apiMode = isApiMode()
  const queryClient = useQueryClient()
  const [items, setItems] = useState<ApprovalItem[]>(() => (apiMode ? [] : loadApprovals()))
  const [loading, setLoading] = useState(apiMode)
  const [error, setError] = useState('')
  const [decidingId, setDecidingId] = useState<string | null>(null)
  const [filter, setFilter] = useState<ApprovalStatus | 'ALL'>('PENDING')
  const [typeFilter, setTypeFilter] = useState<'ALL' | 'CLUB' | 'BUDGET' | 'CONTENT'>('ALL')
  const [dateSort, setDateSort] = useState<'NEWEST' | 'OLDEST'>('NEWEST')
  const [selectedItem, setSelectedItem] = useState<ApprovalItem | null>(null)
  const [modalNote, setModalNote] = useState('')
  const requestRef = useRef(0)

  const pendingCount = useMemo(() => items.filter((i) => i.status === 'PENDING').length, [items])
  const approvedCount = useMemo(() => items.filter((i) => i.status === 'APPROVED').length, [items])
  const rejectedCount = useMemo(() => items.filter((i) => i.status === 'REJECTED').length, [items])
  const allCount = items.length

  const visible = useMemo(() => {
    return items
      .filter((item) => {
        if (filter !== 'ALL' && item.status !== filter) return false
        if (typeFilter !== 'ALL' && item.type !== typeFilter) return false
        return true
      })
      .sort((a, b) => {
        const tA = new Date(a.createdAt).getTime()
        const tB = new Date(b.createdAt).getTime()
        return dateSort === 'NEWEST' ? tB - tA : tA - tB
      })
  }, [items, filter, typeFilter, dateSort])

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
      requestRef.current += 1
    }
  }, [apiMode, fetchApprovals, applyResult])

  const retry = () => {
    setLoading(true)
    setError('')
    void fetchApprovals().then(applyResult)
  }

  const openDetailModal = (item: ApprovalItem) => {
    setSelectedItem(item)
    setModalNote(item.reviewNote ?? '')
  }

  const decide = async (id: string, status: ApprovalStatus, note?: string) => {
    if (!apiMode) {
      const updatedList = updateApproval(id, status, note)
      setItems(updatedList)
      if (selectedItem?.id === id) {
        setSelectedItem(updatedList.find((i) => i.id === id) ?? null)
      }
      return
    }
    setError('')
    setDecidingId(id)
    try {
      await updateApiApproval(id, status, note)
      const fresh = await getApiApprovals()
      setItems(fresh)
      if (selectedItem?.id === id) {
        setSelectedItem(fresh.find((i) => i.id === id) ?? null)
      }
      if (status === 'APPROVED') void queryClient.invalidateQueries({ queryKey: ['clubs'] })
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Không thể cập nhật yêu cầu này.')
    } finally {
      setDecidingId(null)
    }
  }

  const parsePayload = (payloadStr?: string | null): ParsedClubPayload | null => {
    if (!payloadStr) return null
    try {
      return JSON.parse(payloadStr) as ParsedClubPayload
    } catch {
      return null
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

      {/* Bộ chọn Tab kèm số lượng */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {[
          { key: 'PENDING', label: `Chờ duyệt (${pendingCount})` },
          { key: 'APPROVED', label: `Đã duyệt (${approvedCount})` },
          { key: 'REJECTED', label: `Đã từ chối (${rejectedCount})` },
          { key: 'ALL', label: `Tất cả (${allCount})` },
        ].map(({ key, label }) => (
          <button
            key={key}
            onClick={() => setFilter(key as ApprovalStatus | 'ALL')}
            aria-pressed={filter === key}
            className={`whitespace-nowrap rounded-full px-4 py-2 text-sm font-bold transition-colors ${
              filter === key ? 'bg-primary text-white shadow-xs' : 'bg-surface text-text-muted hover:bg-surface-elevated'
            }`}
          >
            {label}
          </button>
        ))}
      </div>

      {/* Bộ lọc loại yêu cầu & sắp xếp ngày */}
      <Card className="p-3">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <span className="text-xs font-semibold text-text-muted flex items-center gap-1">
              <Filter className="size-3.5 text-primary" /> Phân loại:
            </span>
            <Select
              aria-label="Lọc theo loại yêu cầu"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as any)}
              options={[
                { value: 'ALL', label: 'Tất cả loại yêu cầu' },
                { value: 'CLUB', label: 'Thành lập CLB' },
                { value: 'BUDGET', label: 'Kinh phí' },
                { value: 'CONTENT', label: 'Truyền thông' },
              ]}
              className="w-44 text-xs"
            />
          </div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-text-muted">Sắp xếp:</span>
            <Select
              aria-label="Sắp xếp theo ngày"
              value={dateSort}
              onChange={(e) => setDateSort(e.target.value as any)}
              options={[
                { value: 'NEWEST', label: 'Mới nhất trước' },
                { value: 'OLDEST', label: 'Cũ nhất trước' },
              ]}
              className="w-44 text-xs"
            />
          </div>
        </div>
      </Card>

      <div className="space-y-3">
        {loading && <Card className="py-12 text-center text-text-muted">Đang tải yêu cầu…</Card>}
        {!loading && error && (
          <Card className="space-y-3 py-12 text-center">
            <p role="alert" className="text-sm text-error">
              {error}
            </p>
            <Button variant="secondary" onClick={retry}>
              Thử lại
            </Button>
          </Card>
        )}
        {!loading && !error && visible.length === 0 && (
          <Card className="py-12 text-center text-text-muted">
            Không có yêu cầu nào trong danh mục này.
          </Card>
        )}
        {visible.map((item) => (
          <Card
            key={item.id}
            className="p-5 transition-shadow hover:shadow-md cursor-pointer"
            onClick={() => openDetailModal(item)}
          >
            <div className="flex flex-col justify-between gap-4 md:flex-row md:items-start">
              <div className="flex-1">
                <div className="flex flex-wrap items-center gap-2">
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
                <h2 className="mt-2 text-lg font-bold text-navy">{item.title}</h2>
                <p className="mt-1 flex items-center gap-1 text-sm text-text-muted">
                  <User className="size-4 shrink-0 text-text-muted" />
                  {item.requester}
                </p>
                <p className="mt-2 text-sm text-text line-clamp-2">{item.detail}</p>
                <div className="mt-3 flex flex-wrap items-center gap-4 text-xs text-text-muted">
                  <span className="flex items-center gap-1">
                    <Clock3 className="size-3.5" />
                    Gửi ngày {formatShortDate(item.createdAt)}
                  </span>
                  {item.reviewNote && (
                    <span className="text-text-muted italic truncate max-w-md">
                      Ghi chú: {item.reviewNote}
                    </span>
                  )}
                </div>
              </div>

              {/* Action buttons on card */}
              <div
                className="flex items-center gap-2 shrink-0 pt-2 md:pt-0"
                onClick={(e) => e.stopPropagation()}
              >
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => openDetailModal(item)}
                  className="flex items-center gap-1.5"
                >
                  <Eye className="size-4" />
                  Chi tiết
                </Button>
                {item.status === 'PENDING' && (
                  <>
                    <button
                      onClick={() => void decide(item.id, 'REJECTED')}
                      disabled={decidingId === item.id}
                      className="inline-flex items-center gap-1 rounded-lg border border-error px-3 py-1.5 text-sm font-bold text-error hover:bg-error/10 disabled:opacity-60"
                      title="Từ chối nhanh"
                    >
                      <X className="size-4" />
                      Từ chối
                    </button>
                    <button
                      onClick={() => void decide(item.id, 'APPROVED')}
                      disabled={decidingId === item.id}
                      className="inline-flex items-center gap-1 rounded-lg bg-teal px-3 py-1.5 text-sm font-bold text-white hover:bg-teal/90 disabled:opacity-60"
                      title="Duyệt nhanh"
                    >
                      <Check className="size-4" />
                      Duyệt
                    </button>
                  </>
                )}
                {item.status === 'APPROVED' && item.type === 'CLUB' && item.createdClubId && (
                  <Link
                    to={`/clubs/${item.createdClubId}`}
                    className="inline-flex shrink-0 items-center gap-1 rounded-lg bg-navy px-3 py-1.5 text-sm font-bold text-white hover:bg-navy/90"
                  >
                    Xem CLB
                    <ArrowRight className="size-4" />
                  </Link>
                )}
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Modal chi tiết yêu cầu */}
      <Dialog open={Boolean(selectedItem)} onOpenChange={(open) => !open && setSelectedItem(null)}>
        {selectedItem && (
          <DialogContent
            title={`Chi tiết yêu cầu: ${LABEL[selectedItem.type]}`}
            className="max-w-2xl max-h-[90vh] overflow-y-auto"
          >
            <div className="space-y-4 pt-2">
              {/* Header tags */}
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-border pb-3">
                <div className="flex items-center gap-2">
                  <Badge variant="info">{LABEL[selectedItem.type]}</Badge>
                  <Badge
                    variant={
                      selectedItem.status === 'PENDING'
                        ? 'warning'
                        : selectedItem.status === 'APPROVED'
                          ? 'success'
                          : 'error'
                    }
                  >
                    {selectedItem.status === 'PENDING'
                      ? 'Chờ duyệt'
                      : selectedItem.status === 'APPROVED'
                        ? 'Đã duyệt'
                        : 'Đã từ chối'}
                  </Badge>
                </div>
                <span className="text-xs text-text-muted flex items-center gap-1">
                  <Clock3 className="size-3.5" />
                  {formatShortDate(selectedItem.createdAt)}
                </span>
              </div>

              {/* Title & Requester */}
              <div>
                <h3 className="text-xl font-bold text-navy">{selectedItem.title}</h3>
                <p className="mt-1 flex items-center gap-1.5 text-sm text-text-muted">
                  <User className="size-4" />
                  Người gửi: <span className="font-semibold text-text">{selectedItem.requester}</span>
                </p>
              </div>

              {/* Structured Payload Info (if available) */}
              {(() => {
                const parsed = parsePayload(selectedItem.payload)
                if (parsed) {
                  return (
                    <div className="space-y-3 rounded-lg border border-border bg-surface p-4 text-sm">
                      <div className="flex items-center gap-2 font-bold text-navy">
                        <FileText className="size-4 text-primary" />
                        Nội dung đề xuất thành lập câu lạc bộ
                      </div>
                      {parsed.purpose && (
                        <div>
                          <span className="font-semibold text-text">Mục đích / Sứ mệnh:</span>
                          <p className="mt-0.5 text-text-muted whitespace-pre-wrap">{parsed.purpose}</p>
                        </div>
                      )}
                      {parsed.activities && (
                        <div>
                          <span className="font-semibold text-text">Kế hoạch hoạt động:</span>
                          <p className="mt-0.5 text-text-muted whitespace-pre-wrap">{parsed.activities}</p>
                        </div>
                      )}
                      <div className="flex flex-wrap gap-4 pt-1 border-t border-border/60">
                        {parsed.expectedMembers && (
                          <div className="flex items-center gap-1 text-text-muted">
                            <Users className="size-4 text-primary" />
                            <span>Số thành viên sáng lập dự kiến: <strong className="text-navy">{parsed.expectedMembers} thành viên</strong></span>
                          </div>
                        )}
                        {parsed.category && (
                          <div className="text-text-muted">
                            Lĩnh vực: <strong className="text-navy">{parsed.category}</strong>
                          </div>
                        )}
                      </div>

                      {/* Danh sách thành viên sáng lập */}
                      <div className="mt-2 pt-2 border-t border-border/60">
                        <span className="font-semibold text-navy text-xs uppercase tracking-wide">
                          Thành viên sáng lập &amp; Người khởi xướng:
                        </span>
                        <ul className="mt-2 space-y-1.5 text-xs text-text">
                          {((parsed.foundingMembers && parsed.foundingMembers.length > 0
                            ? parsed.foundingMembers
                            : [
                                { name: selectedItem.requester, role: 'Trưởng ban sáng lập', department: 'IT', employeeId: 'MLG00890' },
                                { name: 'Nguyễn Văn An', role: 'Đồng sáng lập', department: 'Khối Kỹ thuật RSA', employeeId: 'MLG00112' },
                                { name: 'Lê Thị Kim Cúc', role: 'Đồng sáng lập', department: 'Phòng Hành chính RSF', employeeId: 'MLG00245' },
                                { name: 'Phạm Minh Tuấn', role: 'Đồng sáng lập', department: 'Trung tâm Nghiên cứu RAF', employeeId: 'MLG00367' },
                                { name: 'Đỗ Thị Thu Thảo', role: 'Đồng sáng lập', department: 'Phòng Kế toán RTVN', employeeId: 'MLG00489' },
                              ]
                          ) as FoundingMember[]).slice(0, Math.max(1, parsed.expectedMembers ?? 5)).map((m, idx) => (
                            <li key={idx} className="flex items-center justify-between rounded bg-surface-elevated/50 px-2 py-1.5 border border-border/40">
                              <div className="flex items-center gap-2">
                                <span className={`size-1.5 rounded-full ${idx === 0 ? 'bg-primary' : 'bg-teal'}`} />
                                <span className="font-semibold text-navy">{m.name}</span>
                                {m.employeeId && <span className="font-mono text-text-muted">({m.employeeId})</span>}
                                {m.department && <span className="text-text-muted">· {m.department}</span>}
                              </div>
                              <Badge variant={idx === 0 ? 'info' : 'neutral'}>
                                {m.role || (idx === 0 ? 'Trưởng ban sáng lập' : 'Đồng sáng lập')}
                              </Badge>
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>
                  )
                }
                return (
                  <div className="rounded-lg border border-border bg-surface p-4 text-sm">
                    <span className="font-semibold text-navy">Mô tả chi tiết:</span>
                    <p className="mt-1 text-text whitespace-pre-wrap">{selectedItem.detail}</p>
                  </div>
                )
              })()}

              {/* Dòng thời gian lịch sử xử lý (Timeline) */}
              <div className="rounded-lg border border-border bg-surface-elevated/70 p-4 text-sm space-y-3">
                <div className="flex items-center gap-1.5 font-bold text-navy">
                  <Clock3 className="size-4 text-primary" />
                  Dòng thời gian &amp; Lịch sử xử lý
                </div>
                <div className="relative pl-6 space-y-4 border-l-2 border-border ml-2 text-xs">
                  {/* Mốc 1: Gửi yêu cầu */}
                  <div className="relative">
                    <div className="absolute -left-[31px] top-0 size-3 rounded-full bg-primary border-2 border-surface" />
                    <p className="font-semibold text-navy text-xs">
                      1. Khởi tạo đề xuất
                    </p>
                    <p className="text-text-muted mt-0.5">
                      Gửi lúc {formatShortDate(selectedItem.createdAt)} bởi <strong className="text-text">{selectedItem.requester}</strong>
                    </p>
                  </div>

                  {/* Mốc 2: Ban quản trị tiếp nhận */}
                  <div className="relative">
                    <div className="absolute -left-[31px] top-0 size-3 rounded-full bg-teal border-2 border-surface" />
                    <p className="font-semibold text-navy text-xs">
                      2. Ban Nhân sự &amp; Quản trị tiếp nhận hồ sơ
                    </p>
                    <p className="text-text-muted mt-0.5">
                      Hệ thống tự động đồng bộ và chuyển tiếp tới Ban Phê duyệt.
                    </p>
                  </div>

                  {/* Mốc 3: Kết quả */}
                  <div className="relative">
                    <div
                      className={`absolute -left-[31px] top-0 size-3 rounded-full border-2 border-surface ${
                        selectedItem.status === 'PENDING'
                          ? 'bg-warning animate-pulse'
                          : selectedItem.status === 'APPROVED'
                            ? 'bg-teal'
                            : 'bg-error'
                      }`}
                    />
                    <p className="font-semibold text-navy text-xs">
                      {selectedItem.status === 'PENDING'
                        ? '3. Đang trong ca trực chờ phê duyệt'
                        : selectedItem.status === 'APPROVED'
                          ? '3. Đã chính thức phê duyệt'
                          : '3. Yêu cầu đã bị từ chối'}
                    </p>
                    {selectedItem.reviewedAt && (
                      <p className="text-text-muted mt-0.5">
                        Xử lý ngày: {formatShortDate(selectedItem.reviewedAt)}
                      </p>
                    )}
                    {selectedItem.reviewNote && (
                      <div className="mt-1.5 rounded bg-background p-2 text-text italic border border-border">
                        &ldquo;{selectedItem.reviewNote}&rdquo;
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Action Form if PENDING */}
              {selectedItem.status === 'PENDING' && (
                <div className="space-y-3 pt-2 border-t border-border">
                  <label className="block text-sm font-semibold text-navy">
                    Ghi chú / Lý do quyết định (tùy chọn khi duyệt, khuyên dùng khi từ chối):
                  </label>
                  <Textarea
                    rows={3}
                    placeholder="Nhập lý do từ chối hoặc hướng dẫn bổ sung cho người đề xuất..."
                    value={modalNote}
                    onChange={(e) => setModalNote(e.target.value)}
                  />
                  <div className="flex flex-wrap justify-end gap-3 pt-2">
                    <Button
                      variant="secondary"
                      onClick={() => setSelectedItem(null)}
                    >
                      Đóng
                    </Button>
                    <Button
                      variant="danger"
                      disabled={decidingId === selectedItem.id}
                      onClick={() => void decide(selectedItem.id, 'REJECTED', modalNote)}
                      className="flex items-center gap-1.5"
                    >
                      <X className="size-4" />
                      Từ chối yêu cầu
                    </Button>
                    <Button
                      variant="primary"
                      disabled={decidingId === selectedItem.id}
                      onClick={() => void decide(selectedItem.id, 'APPROVED', modalNote)}
                      className="flex items-center gap-1.5 bg-teal hover:bg-teal/90 text-white"
                    >
                      <Check className="size-4" />
                      Phê duyệt yêu cầu
                    </Button>
                  </div>
                </div>
              )}

              {selectedItem.status !== 'PENDING' && (
                <div className="flex justify-between items-center pt-2 border-t border-border">
                  {selectedItem.status === 'APPROVED' && selectedItem.type === 'CLUB' && selectedItem.createdClubId ? (
                    <Link
                      to={`/clubs/${selectedItem.createdClubId}`}
                      className="inline-flex items-center gap-1.5 rounded-lg bg-navy px-4 py-2 text-sm font-bold text-white hover:bg-navy/90"
                    >
                      Xem câu lạc bộ đã tạo
                      <ArrowRight className="size-4" />
                    </Link>
                  ) : <div />}
                  <Button variant="secondary" onClick={() => setSelectedItem(null)}>
                    Đóng
                  </Button>
                </div>
              )}
            </div>
          </DialogContent>
        )}
      </Dialog>
    </div>
  )
}
