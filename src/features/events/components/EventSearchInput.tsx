import { useId } from 'react'
import { Search, X } from 'lucide-react'

import { cn } from '@/lib/cn'

export interface EventSearchInputProps {
  value: string
  onChange: (value: string) => void
  placeholder?: string
  className?: string
}

/** Ô tìm kiếm lớn cho trang khám phá — có label (sr-only) và nút xóa 44px. */
export function EventSearchInput({
  value,
  onChange,
  placeholder = 'Tìm tên sự kiện, diễn giả, chủ đề hoặc địa điểm…',
  className,
}: EventSearchInputProps) {
  const id = useId()

  return (
    <div className={cn('relative w-full', className)}>
      <label htmlFor={id} className="sr-only">
        Tìm kiếm sự kiện
      </label>
      <Search
        aria-hidden="true"
        className="pointer-events-none absolute left-3.5 top-1/2 size-5 -translate-y-1/2 text-text-muted"
      />
      <input
        id={id}
        type="text"
        value={value}
        onChange={(event) => onChange(event.target.value)}
        placeholder={placeholder}
        className={cn(
          'h-12 w-full rounded-lg border-[1.5px] border-border bg-background pl-11 pr-12 text-sm text-text',
          'placeholder:text-text-muted focus-visible:outline-2 focus-visible:outline-primary',
        )}
      />
      {value && (
        <button
          type="button"
          aria-label="Xóa tìm kiếm"
          onClick={() => onChange('')}
          className={cn(
            'absolute right-1 top-1/2 inline-flex size-11 -translate-y-1/2 items-center justify-center rounded-full text-text-muted transition-colors',
            'hover:bg-border/60 hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
          )}
        >
          <X aria-hidden="true" className="size-4" />
        </button>
      )}
    </div>
  )
}
