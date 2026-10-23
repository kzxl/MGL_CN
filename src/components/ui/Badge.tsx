import type { HTMLAttributes } from 'react'

import { cn } from '@/lib/cn'

export type BadgeVariant = 'primary' | 'success' | 'warning' | 'error' | 'info' | 'neutral'

export interface BadgeProps extends HTMLAttributes<HTMLSpanElement> {
  variant?: BadgeVariant
  /** Không chỉ dùng màu: hiển thị icon trạng thái */
  icon?: React.ReactNode
}

const variantClasses: Record<BadgeVariant, string> = {
  primary: 'bg-primary/10 text-primary-strong',
  success: 'bg-teal/12 text-teal',
  warning: 'bg-gold/20 text-warning',
  error: 'bg-error/10 text-error',
  info: 'bg-navy/10 text-navy',
  neutral: 'bg-border/60 text-text-muted',
}

export function Badge({ variant = 'neutral', icon, className, children, ...rest }: BadgeProps) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold leading-5',
        variantClasses[variant],
        className,
      )}
      {...rest}
    >
      {icon && (
        <span aria-hidden="true" className="shrink-0">
          {icon}
        </span>
      )}
      {children}
    </span>
  )
}
