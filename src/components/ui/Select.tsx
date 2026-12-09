import { forwardRef, useId, type SelectHTMLAttributes } from 'react'

import { cn } from '@/lib/cn'

export interface SelectOption {
  value: string
  label: string
}

export interface SelectProps extends Omit<SelectHTMLAttributes<HTMLSelectElement>, 'children'> {
  label?: string
  options: SelectOption[]
  /** Ô trống đầu danh sách, ví dụ "Chọn danh mục" */
  placeholder?: string
  error?: string
  hint?: string
}

export const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ label, options, placeholder, error, hint, id, className, ...rest }, ref) => {
    const autoId = useId()
    const selectId = id ?? autoId
    const describedBy = error ? `${selectId}-error` : hint ? `${selectId}-hint` : undefined

    return (
      <div className="flex w-full flex-col gap-1.5">
        {label && (
          <label htmlFor={selectId} className="text-sm font-semibold leading-5 text-text">
            {label}
            {rest.required && (
              <span className="ml-0.5 text-error" aria-hidden="true">
                *
              </span>
            )}
          </label>
        )}
        <div className="relative">
          <select
            ref={ref}
            id={selectId}
            aria-invalid={error ? true : undefined}
            aria-describedby={describedBy}
            className={cn(
              'h-11 w-full appearance-none rounded-sm border-[1.5px] bg-surface px-3.5 pr-10 text-sm text-text',
              'transition-colors focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-primary',
              'disabled:cursor-not-allowed disabled:bg-disabled-background disabled:text-disabled-text',
              error ? 'border-error' : 'border-border',
              className,
            )}
            {...rest}
          >
            {placeholder && <option value="">{placeholder}</option>}
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <span
            aria-hidden="true"
            className="pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2 text-text-muted"
          >
            ▾
          </span>
        </div>
        {error && (
          <p id={`${selectId}-error`} role="alert" className="text-xs font-medium text-error">
            {error}
          </p>
        )}
        {hint && !error && (
          <p id={`${selectId}-hint`} className="text-xs text-text-muted">
            {hint}
          </p>
        )}
      </div>
    )
  },
)

Select.displayName = 'Select'
