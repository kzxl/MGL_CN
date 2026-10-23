import type { ElementType, ReactNode } from 'react'

import { cn } from '@/lib/cn'

export interface VisuallyHiddenProps {
  children: ReactNode
  /** Tag HTML renders, mặc định span */
  as?: ElementType
  className?: string
}

/** Nội dung chỉ đọc cho screen reader, ẩn thị giác. */
export function VisuallyHidden({ children, as: Tag = 'span', className }: VisuallyHiddenProps) {
  return <Tag className={cn('sr-only', className)}>{children}</Tag>
}
