import type { ReactNode } from 'react'

import { cn } from '@/lib/cn'

export interface RankAvatarFrameProps {
  level?: number
  size?: 'sm' | 'md' | 'lg'
  showLevelBadge?: boolean
  children: ReactNode
  className?: string
}

const FRAME_STYLES: Record<
  number,
  {
    outer: string
    badge: string
    crown?: boolean
  }
> = {
  // Cấp 1: Người mới kết nối — viền cơ bản gọn gàng
  1: {
    outer: 'bg-slate-300/80 p-[2px]',
    badge: 'bg-slate-600 text-white',
  },
  // Cấp 2: Đồng hành tích cực — khung Ngọc Lục Bảo
  2: {
    outer:
      'bg-gradient-to-tr from-emerald-600 via-teal-400 to-cyan-300 p-[2.5px] shadow-[0_0_8px_rgba(20,184,166,0.35)]',
    badge: 'bg-teal-600 text-white',
  },
  // Cấp 3: Ngọn lửa gắn kết — khung Lửa Đỏ Vàng
  3: {
    outer:
      'bg-gradient-to-tr from-rose-600 via-orange-500 to-amber-300 p-[2.5px] shadow-[0_0_10px_rgba(249,115,22,0.45)]',
    badge: 'bg-gradient-to-r from-rose-600 to-orange-500 text-white',
  },
  // Cấp 4: Đại sứ văn hóa Mỹ Lan — khung Kim Cương Hoàng Gia
  4: {
    outer:
      'bg-gradient-to-tr from-indigo-600 via-sky-400 to-violet-400 p-[3px] shadow-[0_0_12px_rgba(99,102,241,0.5)]',
    badge: 'bg-gradient-to-r from-indigo-600 to-sky-500 text-white',
  },
  // Cấp 5: Huyền thoại Mỹ Lan — khung Thách Đấu Vàng Kim + Vương miện
  5: {
    outer:
      'bg-gradient-to-tr from-amber-500 via-yellow-300 to-rose-500 p-[3px] shadow-[0_0_14px_rgba(245,158,11,0.65)]',
    badge: 'bg-gradient-to-r from-amber-500 to-rose-500 text-white',
    crown: true,
  },
}

/**
 * Khung viền cấp độ quanh ảnh đại diện theo 5 bậc Danh hiệu (phong cách khung rank ingame).
 */
export function RankAvatarFrame({
  level = 1,
  size = 'sm',
  showLevelBadge = true,
  children,
  className,
}: RankAvatarFrameProps) {
  const safeLevel = Math.min(5, Math.max(1, Math.floor(level)))
  const style = FRAME_STYLES[safeLevel] ?? FRAME_STYLES[1]

  return (
    <span className={cn('relative inline-flex shrink-0 items-center justify-center', className)}>
      {style.crown && (
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute -top-2.5 left-1/2 z-10 -translate-x-1/2 drop-shadow-xs',
            size === 'lg' ? 'text-base' : 'text-xs',
          )}
        >
          👑
        </span>
      )}
      <span className={cn('inline-flex rounded-full', style.outer)}>
        <span className="inline-flex rounded-full bg-surface p-[1.5px]">{children}</span>
      </span>
      {showLevelBadge && safeLevel >= 1 && (
        <span
          aria-hidden="true"
          className={cn(
            'pointer-events-none absolute -bottom-1 left-1/2 z-10 -translate-x-1/2 rounded-full border border-surface font-heading font-extrabold leading-none shadow-xs',
            size === 'lg' ? 'px-2 py-0.5 text-[11px]' : 'px-1.5 py-[1px] text-[9px]',
            style.badge,
          )}
        >
          {safeLevel}
        </span>
      )}
    </span>
  )
}
