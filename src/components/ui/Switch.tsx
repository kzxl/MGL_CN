import { forwardRef, useId, type ButtonHTMLAttributes } from 'react'

import { cn } from '@/lib/cn'

export interface SwitchProps extends Omit<ButtonHTMLAttributes<HTMLButtonElement>, 'onChange'> {
  label: string
  checked: boolean
  onCheckedChange: (checked: boolean) => void
  /** Ẩn nhãn thị giác, vẫn giữ cho screen reader */
  hideLabel?: boolean
}

export const Switch = forwardRef<HTMLButtonElement, SwitchProps>(
  ({ label, checked, onCheckedChange, hideLabel, className, disabled, ...rest }, ref) => {
    const autoId = useId()
    const switchId = rest.id ?? autoId
    const labelId = `${switchId}-label`

    return (
      <div className={cn('flex items-center gap-3', className)}>
        <button
          ref={ref}
          id={switchId}
          role="switch"
          type="button"
          aria-checked={checked}
          aria-labelledby={labelId}
          disabled={disabled}
          onClick={() => onCheckedChange(!checked)}
          className={cn(
            'relative inline-flex h-6 w-11 shrink-0 items-center rounded-full transition-colors',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
            'disabled:cursor-not-allowed disabled:opacity-50',
            checked ? 'bg-teal' : 'bg-disabled-background',
          )}
          {...rest}
        >
          <span
            aria-hidden="true"
            className={cn(
              'inline-block size-5 transform rounded-full bg-white shadow-sm transition-transform',
              checked ? 'translate-x-[22px]' : 'translate-x-[2px]',
            )}
          />
        </button>
        <label
          id={labelId}
          htmlFor={switchId}
          className={cn('cursor-pointer text-sm text-text', hideLabel && 'sr-only')}
        >
          {label}
        </label>
      </div>
    )
  },
)

Switch.displayName = 'Switch'
