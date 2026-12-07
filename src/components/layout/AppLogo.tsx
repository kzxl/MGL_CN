import { cn } from '@/lib/cn'

/** Logo Mỹ Lan Connect — dùng chung cho Employee và Admin shell. */
export interface AppLogoProps {
  /** Chiều cao logo */
  size?: 'sm' | 'md'
  /** Hiển thị kèm tên thương hiệu */
  showName?: boolean
  className?: string
}

const sizeClasses = {
  sm: 'h-9',
  md: 'h-10',
} as const

export function AppLogo({ size = 'md', showName = true, className }: AppLogoProps) {
  return (
    <span className={cn('inline-flex items-center gap-2.5', className)}>
      <img
        src="/assets/brand/logo-mark.webp"
        alt=""
        aria-hidden="true"
        className={cn('w-auto shrink-0 object-contain', sizeClasses[size])}
      />
      {showName && (
        <span className="flex min-w-0 flex-col leading-tight">
          <span className="font-heading text-base font-bold text-navy">Mỹ Lan Connect</span>
          <span className="text-[11px] text-text-muted">Mỹ Lan Group • Trà Vinh</span>
        </span>
      )}
    </span>
  )
}
