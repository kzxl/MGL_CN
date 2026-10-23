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
        'mx-auto w-full max-w-[1280px] px-4 py-6 md:px-8 lg:px-14',
        'focus:outline-none',
        className,
      )}
    >
      {children}
    </main>
  )
}
