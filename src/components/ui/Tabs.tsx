import { useId, useRef, useState, type KeyboardEvent, type ReactNode } from 'react'

import { cn } from '@/lib/cn'

export interface TabItem {
  id: string
  label: string
  content: ReactNode
}

export interface TabsProps {
  items: TabItem[]
  defaultValue?: string
  /** Gọi khi người dùng đổi tab */
  onValueChange?: (id: string) => void
  className?: string
  /** Nhãn cho vùng tab (aria-label) */
  ariaLabel?: string
}

export function Tabs({
  items,
  defaultValue,
  onValueChange,
  className,
  ariaLabel = 'Chuyển giữa các thẻ',
}: TabsProps) {
  const [activeId, setActiveId] = useState(defaultValue ?? items[0]?.id ?? '')
  const tabRefs = useRef<Record<string, HTMLButtonElement | null>>({})
  const baseId = useId()

  /** Hàm chọn tab duy nhất cho cả click lẫn keyboard. Không gọi callback khi chọn lại tab hiện tại. */
  const activate = (id: string, options?: { moveFocus?: boolean }) => {
    if (id === activeId) return
    setActiveId(id)
    onValueChange?.(id)
    if (options?.moveFocus) tabRefs.current[id]?.focus()
  }

  const handleKeyDown = (event: KeyboardEvent<HTMLButtonElement>, currentId: string) => {
    const index = items.findIndex((item) => item.id === currentId)
    if (index === -1) return

    let nextIndex: number | null = null
    if (event.key === 'ArrowRight') nextIndex = (index + 1) % items.length
    else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + items.length) % items.length
    else if (event.key === 'Home') nextIndex = 0
    else if (event.key === 'End') nextIndex = items.length - 1

    if (nextIndex !== null) {
      event.preventDefault()
      const next = items[nextIndex]
      if (next) activate(next.id, { moveFocus: true })
    }
  }

  const activeItem = items.find((item) => item.id === activeId) ?? items[0]

  return (
    <div className={cn('flex flex-col gap-4', className)}>
      <div role="tablist" aria-label={ariaLabel} className="flex gap-1 border-b border-border">
        {items.map((item) => {
          const selected = item.id === activeId
          return (
            <button
              key={item.id}
              ref={(node) => {
                tabRefs.current[item.id] = node
              }}
              id={`${baseId}-tab-${item.id}`}
              role="tab"
              type="button"
              aria-selected={selected}
              aria-controls={`${baseId}-panel-${item.id}`}
              tabIndex={selected ? 0 : -1}
              onClick={() => activate(item.id)}
              onKeyDown={(event) => handleKeyDown(event, item.id)}
              className={cn(
                'min-h-11 rounded-t-sm px-4 text-sm font-semibold transition-colors',
                'focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-primary',
                selected
                  ? 'border-b-2 border-primary text-primary-strong'
                  : 'text-text-muted hover:text-text',
              )}
            >
              {item.label}
            </button>
          )
        })}
      </div>
      {activeItem && (
        <div
          id={`${baseId}-panel-${activeItem.id}`}
          role="tabpanel"
          aria-labelledby={`${baseId}-tab-${activeItem.id}`}
          tabIndex={0}
        >
          {activeItem.content}
        </div>
      )}
    </div>
  )
}
