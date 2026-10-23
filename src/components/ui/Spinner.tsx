import { cn } from '@/lib/cn'
import { VisuallyHidden } from '@/components/ui/VisuallyHidden'

export interface SpinnerProps {
  size?: 'sm' | 'md' | 'lg'
  /** Nhãn cho screen reader; để trống thì spinner được đánh dấu aria-hidden */
  label?: string
  className?: string
}

const sizeClasses = {
  sm: 'size-4',
  md: 'size-6',
  lg: 'size-10',
} as const

export function Spinner({ size = 'md', label, className }: SpinnerProps) {
  return (
    <span role="status" className={cn('inline-flex', className)}>
      <svg
        className={cn('animate-spin text-primary', sizeClasses[size])}
        viewBox="0 0 24 24"
        fill="none"
        aria-hidden={!label}
      >
        <circle
          className="opacity-25"
          cx="12"
          cy="12"
          r="10"
          stroke="currentColor"
          strokeWidth="4"
        />
        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v4a4 4 0 00-4 4H4z" />
      </svg>
      {label && <VisuallyHidden>{label}</VisuallyHidden>}
    </span>
  )
}
