import { Award, CheckCircle2, Lock } from 'lucide-react'

import { Badge } from '@/components/ui/Badge'
import type { GamificationBadgeItem } from '@/features/engagement/gamification-query'
import { cn } from '@/lib/cn'

const TIER_LABELS: Record<string, string> = {
  PARTICIPANT: 'Tham gia',
  PODIUM: 'Đạt giải',
  ACTIVE_ROLE: 'Đang đương nhiệm',
  UNLOCKED: 'Đã mở khóa',
}

export interface GamificationBadgeShelfProps {
  badges: GamificationBadgeItem[]
  unlockedCount: number
}

export function GamificationBadgeShelf({ badges, unlockedCount }: GamificationBadgeShelfProps) {
  return (
    <section className="rounded-xl border border-border bg-surface p-5 shadow-card sm:p-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="flex items-center gap-2 font-heading text-lg font-bold text-navy">
            <Award aria-hidden="true" className="size-5 text-primary" />
            Bộ sưu tập Huy hiệu thành tích
          </h2>
          <p className="mt-0.5 text-xs text-text-muted">
            Mở khóa tự động từ các hoạt động cộng đồng và CLB công khai đã được xác nhận.
          </p>
        </div>
        <Badge variant={unlockedCount > 0 ? 'success' : 'neutral'}>
          {unlockedCount} / {badges.length} huy hiệu
        </Badge>
      </div>

      <div className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
        {badges.map((badge) => {
          const pct = Math.min(100, Math.round((badge.progress / Math.max(1, badge.target)) * 100))
          return (
            <div
              key={badge.key}
              className={cn(
                'flex flex-col justify-between rounded-xl border p-3.5 transition-all',
                badge.unlocked
                  ? 'border-primary/30 bg-gradient-to-br from-primary/5 via-surface to-surface shadow-xs'
                  : 'border-border bg-background/60 opacity-75',
              )}
            >
              <div>
                <div className="flex items-start justify-between gap-2">
                  <span
                    aria-hidden="true"
                    className={cn(
                      'flex size-10 items-center justify-center rounded-xl text-xl',
                      badge.unlocked ? 'bg-primary/10' : 'bg-border/60 grayscale',
                    )}
                  >
                    {badge.emoji}
                  </span>
                  {badge.unlocked ? (
                    <span className="inline-flex items-center gap-1 rounded-full bg-teal/10 px-2 py-0.5 text-[10px] font-bold text-teal">
                      <CheckCircle2 aria-hidden="true" className="size-3" />
                      {TIER_LABELS[badge.tier ?? 'UNLOCKED'] ?? 'Đã đạt'}
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 rounded-full bg-border/60 px-2 py-0.5 text-[10px] font-semibold text-text-muted">
                      <Lock aria-hidden="true" className="size-3" />
                      {badge.progress}/{badge.target}
                    </span>
                  )}
                </div>
                <h3 className="mt-2.5 text-sm font-bold text-navy">{badge.name}</h3>
                <p className="mt-1 text-[11px] leading-relaxed text-text-muted">
                  {badge.description}
                </p>
              </div>

              <div className="mt-3">
                {badge.unlocked ? (
                  <p className="text-[10px] font-medium text-teal">
                    {badge.unlockedAt
                      ? `Mở khóa ${new Date(badge.unlockedAt).toLocaleDateString('vi-VN')}`
                      : 'Đã mở khóa'}
                  </p>
                ) : (
                  <div className="h-1.5 overflow-hidden rounded-full bg-border">
                    <div
                      className="h-full rounded-full bg-primary/60 transition-[width]"
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                )}
              </div>
            </div>
          )
        })}
      </div>
    </section>
  )
}
