import { AlertTriangle } from 'lucide-react'
import type { ReactNode } from 'react'

import { Button } from '@/components/ui/Button'
import { cn } from '@/lib/cn'

export interface ErrorStateProps {
  title?: string
  description?: string
  /** Nhãn nút thử lại, mặc định "Thử lại" */
  retryLabel?: string
  /** Gọi khi bấm nút thử lại */
  onRetry?: () => void
  /** Nút hành động thay thế nút thử lại */
  action?: ReactNode
  className?: string
}

export function ErrorState({
  title = 'Đã xảy ra lỗi',
  description = 'Không thể tải dữ liệu lúc này. Vui lòng thử lại.',
  retryLabel = 'Thử lại',
  onRetry,
  action,
  className,
}: ErrorStateProps) {
  return (
    <div
      role="alert"
      className={cn(
        'flex flex-col items-center justify-center gap-3 rounded-lg border border-error/30 bg-error/5 px-6 py-12 text-center',
        className,
      )}
    >
      <span aria-hidden="true" className="text-error">
        <AlertTriangle className="size-8" />
      </span>
      <h3 className="font-heading text-lg font-semibold text-text">{title}</h3>
      <p className="max-w-sm text-sm text-text-muted">{description}</p>
      <div className="mt-2 flex flex-wrap justify-center gap-3">
        {onRetry && (
          <Button variant="secondary" size="sm" onClick={onRetry}>
            {retryLabel}
          </Button>
        )}
        {action}
      </div>
    </div>
  )
}
