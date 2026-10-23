import { cn } from '@/lib/cn'

export type SkeletonVariant = 'text' | 'block' | 'circle'

export interface SkeletonProps {
  variant?: SkeletonVariant
  /** Chiều rộng Tailwind tùy chọn, vd "w-40" */
  className?: string
  /** Số dòng cho variant="text" */
  lines?: number
}

export function Skeleton({ variant = 'text', className, lines = 1 }: SkeletonProps) {
  if (variant === 'text' && lines > 1) {
    return (
      <span aria-hidden="true" className="flex flex-col gap-2">
        {Array.from({ length: lines }, (_, index) => (
          <span
            key={index}
            className={cn(
              'h-4 animate-pulse rounded-sm bg-border/70',
              index === lines - 1 && 'w-3/5',
              className,
            )}
          />
        ))}
      </span>
    )
  }

  return (
    <span
      aria-hidden="true"
      className={cn(
        'block animate-pulse bg-border/70',
        variant === 'text' && 'h-4 rounded-sm',
        variant === 'block' && 'rounded-lg',
        variant === 'circle' && 'rounded-full',
        className,
      )}
    />
  )
}
