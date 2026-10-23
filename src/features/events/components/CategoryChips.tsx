import { cn } from '@/lib/cn'

export interface CategoryChipOption {
  value: string
  label: string
  count?: number
}

export interface CategoryChipsProps {
  options: CategoryChipOption[]
  selected: string
  onSelect: (value: string) => void
  className?: string
}

/**
 * Chip danh mục dạng toggle — dùng aria-pressed (không chỉ màu).
 * Cuộn ngang trên mobile, không tràn container.
 */
export function CategoryChips({ options, selected, onSelect, className }: CategoryChipsProps) {
  return (
    <div
      role="group"
      aria-label="Chủ đề"
      className={cn('flex items-center gap-2 overflow-x-auto pb-1 sm:pb-0', className)}
    >
      {options.map((option) => {
        const active = option.value === selected
        return (
          <button
            key={option.value || 'all'}
            type="button"
            aria-pressed={active}
            onClick={() => onSelect(option.value)}
            className={cn(
              'inline-flex min-h-11 shrink-0 items-center gap-1 rounded-full px-4 text-sm font-semibold transition-colors',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
              active
                ? 'bg-primary text-white'
                : 'border border-border bg-surface text-text-muted hover:bg-background hover:text-text',
            )}
          >
            {option.label}
            {option.count !== undefined && (
              <span className={active ? 'text-white/80' : 'text-text-muted'}>
                {`(${option.count})`}
              </span>
            )}
          </button>
        )
      })}
    </div>
  )
}
