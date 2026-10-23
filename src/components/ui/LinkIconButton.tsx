import type { ReactNode } from 'react'
import { Link, type LinkProps } from 'react-router-dom'

import { cn } from '@/lib/cn'

export type LinkIconButtonVariant = 'primary' | 'secondary' | 'ghost'

export interface LinkIconButtonProps extends Omit<LinkProps, 'className'> {
  /** Bắt buộc: nhãn truy cập cho link chỉ có icon */
  label: string
  /** Icon trang trí (được đánh dấu aria-hidden) */
  icon: ReactNode
  variant?: LinkIconButtonVariant
  className?: string
}

const variantClasses: Record<LinkIconButtonVariant, string> = {
  primary: 'bg-primary text-white hover:bg-primary-strong',
  secondary: 'border border-navy text-navy hover:bg-navy hover:text-white',
  ghost: 'text-navy hover:bg-navy/5',
}

/**
 * Biến thể link của IconButton — dùng khi hành động là điều hướng (React Router).
 * Render đúng một phần tử tương tác (<a>), không bọc button bên trong link.
 */
export function LinkIconButton({
  label,
  icon,
  variant = 'ghost',
  className,
  ...rest
}: LinkIconButtonProps) {
  return (
    <Link
      aria-label={label}
      title={label}
      className={cn(
        'inline-flex size-11 items-center justify-center rounded-full transition-colors',
        'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
        variantClasses[variant],
        className,
      )}
      {...rest}
    >
      <span aria-hidden="true">{icon}</span>
    </Link>
  )
}
