import { Award, CheckCircle2, Info, Lock, ShieldAlert } from 'lucide-react'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Dialog, DialogContent } from '@/components/ui/Dialog'
import type { UserGamificationSummary } from '@/features/engagement/gamification-query'
import { cn } from '@/lib/cn'

const SOURCE_LABELS: Record<string, string> = {
  EVENT: 'Sự kiện',
  CLUB: 'Câu lạc bộ',
  COMMUNITY: 'Cộng đồng',
  APPRECIATION: 'Lời cảm ơn',
  TOURNAMENT: 'Giải đấu',
  SYSTEM: 'Hệ thống',
}

export interface GamificationPointsModalProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  summary: UserGamificationSummary | undefined
  userName?: string
}

export function GamificationPointsModal({
  open,
  onOpenChange,
  summary,
  userName,
}: GamificationPointsModalProps) {
  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        title="Điểm gắn kết Mỹ Lan Connect"
        description="Quy tắc cộng điểm minh bạch và nhật ký hoạt động được hệ thống xác thực."
      >
        {!summary ? (
          <p className="py-6 text-center text-sm text-text-muted">Đang tải dữ liệu điểm gắn kết…</p>
        ) : (
          <div className="space-y-4">
            {/* Tổng điểm & Danh hiệu */}
            <div className="rounded-xl border border-primary/20 bg-gradient-to-br from-primary/10 via-surface to-surface p-4">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="text-[11px] font-bold uppercase tracking-wider text-primary-strong">
                    Tổng điểm tích lũy trọn đời
                  </p>
                  <div className="mt-1 flex items-baseline gap-2">
                    <span className="font-heading text-3xl font-bold text-navy">
                      {summary.totalPoints}
                    </span>
                    <span className="text-sm font-semibold text-text-muted">điểm gắn kết</span>
                  </div>
                </div>
                <div className="text-right">
                  <span className="inline-flex items-center gap-1.5 rounded-full bg-navy px-3 py-1 text-xs font-bold text-white">
                    <span>{summary.rank.emoji}</span>
                    <span>
                      Cấp {summary.rank.level} · {summary.rank.title}
                    </span>
                  </span>
                  <p className="mt-1 text-xs text-text-muted">
                    {summary.rank.nextLevelPoints
                      ? `Còn ${summary.rank.pointsToNext} điểm để lên cấp ${summary.rank.level + 1}`
                      : 'Bạn đã đạt cấp độ cao nhất!'}
                  </p>
                </div>
              </div>
              <div className="mt-3 h-2 overflow-hidden rounded-full bg-border">
                <div
                  className="h-full rounded-full bg-primary transition-[width]"
                  style={{ width: `${summary.rank.progressPercent}%` }}
                />
              </div>
              <p className="mt-2 flex items-center gap-1.5 text-[11px] text-text-muted">
                <Info aria-hidden="true" className="size-3.5 shrink-0 text-primary" />
                Điểm tích lũy để ghi nhận &amp; lan tỏa văn hóa Mỹ Lan, không dùng đánh giá KPI hay
                lương thưởng.
              </p>
            </div>

            {/* Quy tắc cộng điểm */}
            <div>
              <h3 className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-navy">
                <Award aria-hidden="true" className="size-3.5 text-primary" />
                Quy tắc cộng điểm &amp; chống spam
              </h3>
              <div className="mt-2 grid gap-2 sm:grid-cols-2">
                {summary.rules.map((rule) => (
                  <div
                    key={rule.actionType}
                    className="flex items-start justify-between gap-2 rounded-lg border border-border bg-background/70 px-3 py-2"
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold text-navy">{rule.label}</p>
                      <p className="text-[11px] text-text-muted">{rule.note}</p>
                    </div>
                    <span className="shrink-0 rounded-full bg-teal/10 px-2 py-0.5 text-xs font-bold text-teal">
                      +{rule.points}đ
                    </span>
                  </div>
                ))}
              </div>
              <p className="mt-2 flex items-center gap-1.5 rounded-lg bg-amber-50 px-3 py-2 text-[11px] text-amber-800">
                <Lock aria-hidden="true" className="size-3.5 shrink-0" />
                Hoạt động phát sinh trong <strong>CLB Riêng tư</strong> không cộng điểm vào bảng
                xếp hạng và danh hiệu chung.
              </p>
            </div>

            {/* Nhật ký lịch sử cộng điểm */}
            <div>
              <h3 className="text-xs font-bold uppercase tracking-wider text-navy">
                Lịch sử cộng điểm {userName ? `(${userName})` : ''} · {summary.history.length} giao
                dịch
              </h3>
              {summary.history.length === 0 ? (
                <p className="mt-2 rounded-lg border border-dashed border-border p-4 text-center text-xs text-text-muted">
                  Chưa có lịch sử cộng điểm. Tham gia CLB công khai, đăng bài Cộng đồng hoặc check-in
                  sự kiện để tích điểm nhé!
                </p>
              ) : (
                <div className="mt-2 max-h-64 divide-y divide-border overflow-y-auto rounded-lg border border-border">
                  {summary.history.map((item) => {
                    const isRevoked = item.status === 'REVOKED'
                    return (
                      <div
                        key={item.id}
                        className={cn(
                          'flex items-start justify-between gap-3 px-3 py-2.5 text-xs',
                          isRevoked && 'bg-background/60 opacity-70',
                        )}
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-1.5">
                            {isRevoked ? (
                              <ShieldAlert
                                aria-hidden="true"
                                className="size-3.5 shrink-0 text-error"
                              />
                            ) : (
                              <CheckCircle2
                                aria-hidden="true"
                                className="size-3.5 shrink-0 text-teal"
                              />
                            )}
                            <span
                              className={cn(
                                'font-semibold text-navy',
                                isRevoked && 'line-through',
                              )}
                            >
                              {item.title}
                            </span>
                          </div>
                          <div className="mt-1 flex flex-wrap items-center gap-2 text-[11px] text-text-muted">
                            <Badge variant="neutral">
                              {SOURCE_LABELS[item.sourceCategory] ?? item.sourceCategory}
                            </Badge>
                            <span>{new Date(item.createdAt).toLocaleString('vi-VN')}</span>
                            <Badge variant={isRevoked ? 'error' : 'success'}>
                              {isRevoked
                                ? `Đã thu hồi${item.revokedReason ? ` · ${item.revokedReason}` : ''}`
                                : 'Đã xác nhận'}
                            </Badge>
                          </div>
                        </div>
                        <span
                          className={cn(
                            'shrink-0 font-heading text-sm font-bold',
                            isRevoked
                              ? 'text-text-muted line-through'
                              : item.points >= 0
                                ? 'text-teal'
                                : 'text-error',
                          )}
                        >
                          {item.points > 0 ? `+${item.points}` : item.points}đ
                        </span>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>

            <div className="flex justify-end pt-1">
              <Button size="sm" onClick={() => onOpenChange(false)}>
                Đóng
              </Button>
            </div>
          </div>
        )}
      </DialogContent>
    </Dialog>
  )
}
