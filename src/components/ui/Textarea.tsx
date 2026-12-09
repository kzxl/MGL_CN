import { forwardRef, useId, type TextareaHTMLAttributes } from 'react'

import { cn } from '@/lib/cn'

export interface TextareaProps extends TextareaHTMLAttributes<HTMLTextAreaElement> {
  label?: string
  error?: string
  hint?: string
}

export const Textarea = forwardRef<HTMLTextAreaElement, TextareaProps>(
  ({ label, error, hint, id, className, rows = 4, ...rest }, ref) => {
    const autoId = useId()
    const fieldId = id ?? autoId
    const describedBy = error ? `${fieldId}-error` : hint ? `${fieldId}-hint` : undefined

    return (
      <div className="flex w-full flex-col gap-1.5">
        {label && (
          <label htmlFor={fieldId} className="text-sm font-semibold leading-5 text-text">
            {label}
            {rest.required && (
              <span className="ml-0.5 text-error" aria-hidden="true">
                *
              </span>
            )}
          </label>
        )}
        <textarea
          ref={ref}
          id={fieldId}
          rows={rows}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            'w-full rounded-sm border-[1.5px] bg-surface px-3.5 py-2.5 text-sm text-text',
            'placeholder:text-text-muted',
            'transition-colors focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-primary',
            'disabled:cursor-not-allowed disabled:bg-disabled-background disabled:text-disabled-text',
            error ? 'border-error' : 'border-border',
            className,
          )}
          {...rest}
        />
        {error && (
          <p id={`${fieldId}-error`} role="alert" className="text-xs font-medium text-error">
            {error}
          </p>
        )}
        {hint && !error && (
          <p id={`${fieldId}-hint`} className="text-xs text-text-muted">
            {hint}
          </p>
        )}
      </div>
    )
  },
)

Textarea.displayName = 'Textarea'
