import type { ReactNode } from 'react'

import { cn } from '@/lib/cn'

export interface PageContainerProps {
  children: ReactNode
  className?: string
}

/**
 * Vùng nội dung chính của layout.
 * Có id="main-content" để SkipLink trỏ tới.
 */
export function PageContainer({ children, className }: PageContainerProps) {
  return (
    <main
      id="main-content"
      tabIndex={-1}
      className={cn(
        'mx-auto w-full max-w-[1680px] px-4 py-4 sm:px-5 lg:px-7 lg:py-5',
        'focus:outline-none',
        className,
      )}
    >
      {children}
    </main>
  )
}
