import { cn } from '@/lib/cn'

/** Skip-to-content link — luôn là phần tử đầu tiên trong DOM. */
export function SkipLink({ targetId = 'main-content' }: { targetId?: string }) {
  return (
    <a
      href={`#${targetId}`}
      className={cn(
        'sr-only focus:not-sr-only focus:fixed focus:left-4 focus:top-4 focus:z-[70]',
        'focus:inline-flex focus:h-11 focus:items-center focus:rounded-sm focus:bg-navy focus:px-4 focus:text-white',
      )}
    >
      Đi tới nội dung chính
    </a>
  )
}
