import { forwardRef, useId, type InputHTMLAttributes } from 'react'

import { cn } from '@/lib/cn'

export interface CheckboxProps extends Omit<InputHTMLAttributes<HTMLInputElement>, 'type'> {
  label: string
  /** Mô tả phụ dưới nhãn */
  description?: string
}

export const Checkbox = forwardRef<HTMLInputElement, CheckboxProps>(
  ({ label, description, id, className, ...rest }, ref) => {
    const autoId = useId()
    const inputId = id ?? autoId
    const descId = description ? `${inputId}-desc` : undefined

    return (
      <div className={cn('flex items-start gap-3', className)}>
        <input
          ref={ref}
          id={inputId}
          type="checkbox"
          aria-describedby={descId}
          className="mt-0.5 size-5 shrink-0 cursor-pointer appearance-none rounded-xs border-[1.5px] border-navy bg-surface transition-colors checked:border-primary checked:bg-primary checked:bg-[url('data:image/svg+xml;utf8,<svg xmlns=%22http://www.w3.org/2000/svg%22 viewBox=%220 0 24 24%22 fill=%22none%22 stroke=%22white%22 stroke-width=%223%22 stroke-linecap=%22round%22 stroke-linejoin=%22round%22><polyline points=%2220 6 9 17 4 12%22/></svg>')] checked:bg-center checked:bg-no-repeat disabled:cursor-not-allowed disabled:border-disabled-background disabled:bg-disabled-background"
          {...rest}
        />
        <label htmlFor={inputId} className="cursor-pointer text-sm leading-6 text-text">
          {label}
          {description && (
            <span id={descId} className="block text-xs font-normal text-text-muted">
              {description}
            </span>
          )}
        </label>
      </div>
    )
  },
)

Checkbox.displayName = 'Checkbox'
