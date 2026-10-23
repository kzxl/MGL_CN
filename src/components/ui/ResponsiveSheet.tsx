import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'

import { cn } from '@/lib/cn'

export interface ResponsiveSheetProps {
  open: boolean
  onOpenChange: (open: boolean) => void
  title: string
  description?: string
  children: ReactNode
  className?: string
}

/**
 * Cùng primitive Radix Dialog:
 * - Mobile (< md): bottom sheet bám đáy.
 * - Desktop (>= md): modal trung tâm như Dialog.
 */
export function ResponsiveSheet({
  open,
  onOpenChange,
  title,
  description,
  children,
  className,
}: ResponsiveSheetProps) {
  return (
    <DialogPrimitive.Root open={open} onOpenChange={onOpenChange}>
      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-overlay backdrop-blur-[2px]" />
        <DialogPrimitive.Content
          className={cn(
            /* Mobile: bottom sheet — pb bao gồm iOS safe-area, không tăng ở desktop */
            'fixed inset-x-0 bottom-0 z-50 max-h-[88dvh] overflow-y-auto rounded-t-xl bg-surface px-6 pt-6 pb-[calc(1.5rem+env(safe-area-inset-bottom,0px))] shadow-overlay',
            /* Desktop: modal trung tâm — padding thường, không safe-area */
            'md:inset-x-auto md:bottom-auto md:left-1/2 md:top-1/2 md:w-[calc(100vw-2rem)] md:max-w-lg md:-translate-x-1/2 md:-translate-y-1/2 md:rounded-xl md:p-6',
            'focus:outline-none',
            className,
          )}
        >
          {/* Drag handle — chỉ hiển thị trên mobile */}
          <div
            aria-hidden="true"
            className="mx-auto mb-4 h-1 w-10 rounded-full bg-border md:hidden"
          />
          <div className="mb-4 pr-10">
            <DialogPrimitive.Title className="font-heading text-xl font-semibold text-text">
              {title}
            </DialogPrimitive.Title>
            {description && (
              <DialogPrimitive.Description className="mt-1.5 text-sm text-text-muted">
                {description}
              </DialogPrimitive.Description>
            )}
          </div>
          {!description && (
            <DialogPrimitive.Description className="sr-only">{title}</DialogPrimitive.Description>
          )}
          {children}
          <DialogPrimitive.Close
            aria-label="Đóng"
            className={cn(
              'absolute right-4 top-4 inline-flex size-11 items-center justify-center rounded-full text-text-muted',
              'transition-colors hover:bg-background hover:text-text',
              'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
            )}
          >
            <X aria-hidden="true" className="size-5" />
          </DialogPrimitive.Close>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
