import type { HTMLAttributes, ReactNode } from 'react'

import { cn } from '@/lib/cn'

export interface CardProps extends HTMLAttributes<HTMLDivElement> {
  /** Bật hover elevation (dùng cho card có tương tác) */
  interactive?: boolean
  /** Bỏ padding mặc định, ví dụ card chứa media tràn viền */
  flush?: boolean
  children: ReactNode
}

export function Card({ interactive, flush, className, children, ...rest }: CardProps) {
  return (
    <div
      className={cn(
        'rounded-lg border border-border bg-surface shadow-card',
        !flush && 'p-6',
        interactive &&
          'transition-shadow hover:-translate-y-0.5 hover:shadow-card-hover motion-reduce:transform-none',
        className,
      )}
      {...rest}
    >
      {children}
    </div>
  )
}
