import { forwardRef, useId, type InputHTMLAttributes } from 'react'

import { cn } from '@/lib/cn'

export interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  /** Nhãn hiển thị — luôn render để liên kết label với input */
  label?: string
  /** Thông báo lỗi — kèm aria-invalid, không chỉ dùng màu */
  error?: string
  /** Mô tả bổ sung dưới ô nhập */
  hint?: string
}

export const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ label, error, hint, id, className, ...rest }, ref) => {
    const autoId = useId()
    const inputId = id ?? autoId
    const describedBy = error ? `${inputId}-error` : hint ? `${inputId}-hint` : undefined

    return (
      <div className="flex w-full flex-col gap-1.5">
        {label && (
          <label htmlFor={inputId} className="text-sm font-semibold leading-5 text-text">
            {label}
            {rest.required && (
              <span className="ml-0.5 text-error" aria-hidden="true">
                *
              </span>
            )}
          </label>
        )}
        <input
          ref={ref}
          id={inputId}
          aria-invalid={error ? true : undefined}
          aria-describedby={describedBy}
          className={cn(
            'h-11 w-full rounded-sm border-[1.5px] bg-surface px-3.5 text-sm text-text',
            'placeholder:text-text-muted',
            'transition-colors focus-visible:outline-2 focus-visible:outline-offset-0 focus-visible:outline-primary',
            'disabled:cursor-not-allowed disabled:bg-disabled-background disabled:text-disabled-text',
            error ? 'border-error' : 'border-border',
            className,
          )}
          {...rest}
        />
        {error && (
          <p id={`${inputId}-error`} role="alert" className="text-xs font-medium text-error">
            {error}
          </p>
        )}
        {hint && !error && (
          <p id={`${inputId}-hint`} className="text-xs text-text-muted">
            {hint}
          </p>
        )}
      </div>
    )
  },
)

Input.displayName = 'Input'
