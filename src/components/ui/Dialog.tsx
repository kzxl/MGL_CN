import * as DialogPrimitive from '@radix-ui/react-dialog'
import { X } from 'lucide-react'
import type { ReactNode } from 'react'

import { cn } from '@/lib/cn'

export const Dialog = DialogPrimitive.Root
export const DialogTrigger = DialogPrimitive.Trigger

export interface DialogContentProps {
  title: string
  /** Mô tả ngữ cảnh cho dialog — nên có để screen reader thông báo đầy đủ */
  description?: string
  children: ReactNode
  className?: string
}

/**
 * Dialog trung tâm cho desktop.
 * Radix tự xử lý focus trap, Escape và aria.
 */
export function DialogContent({ title, description, children, className }: DialogContentProps) {
  return (
    <DialogPrimitive.Portal>
      <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-overlay backdrop-blur-[2px]" />
      <DialogPrimitive.Content
        className={cn(
          'fixed left-1/2 top-1/2 z-50 w-[calc(100vw-2rem)] max-w-lg -translate-x-1/2 -translate-y-1/2',
          'max-h-[85dvh] overflow-y-auto rounded-xl bg-surface p-6 shadow-overlay',
          'focus:outline-none',
          className,
        )}
      >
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
          aria-label="Đóng hộp thoại"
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
  )
}
