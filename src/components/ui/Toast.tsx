import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { createPortal } from 'react-dom'
import { CheckCircle2, Info, X } from 'lucide-react'

import { ToastContext, type ToastOptions } from '@/components/ui/toast-context'
import { cn } from '@/lib/cn'

export type ToastVariant = NonNullable<ToastOptions['variant']>

interface ToastItem {
  id: string
  message: string
  variant: ToastVariant
  duration: number
}

const MAX_VISIBLE_TOASTS = 3
const DEFAULT_DURATION = 4000

const variantClasses: Record<ToastVariant, string> = {
  success: 'border-teal/40 bg-surface text-text',
  info: 'border-navy/30 bg-surface text-text',
  error: 'border-error/40 bg-surface text-text',
}

const variantIcons: Record<ToastVariant, ReactNode> = {
  success: <CheckCircle2 aria-hidden="true" className="size-5 shrink-0 text-teal" />,
  info: <Info aria-hidden="true" className="size-5 shrink-0 text-navy" />,
  error: <X aria-hidden="true" className="size-5 shrink-0 text-error" />,
}

let toastCounter = 0
function generateToastId(): string {
  if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
    return crypto.randomUUID()
  }
  toastCounter += 1
  return `toast-${toastCounter}`
}

/**
 * Foundation cho toast notification.
 * Đơn giản, aria-live để screen reader đọc thông báo.
 */
export function ToastProvider({ children }: { children: ReactNode }) {
  const [toasts, setToasts] = useState<ToastItem[]>([])
  const timersRef = useRef(new Map<string, ReturnType<typeof setTimeout>>())

  const dismiss = useCallback((id: string) => {
    const timer = timersRef.current.get(id)
    if (timer) {
      clearTimeout(timer)
      timersRef.current.delete(id)
    }
    setToasts((current) => current.filter((toastItem) => toastItem.id !== id))
  }, [])

  const toast = useCallback(
    (message: string, options: ToastOptions = {}) => {
      const item: ToastItem = {
        id: generateToastId(),
        message,
        variant: options.variant ?? 'info',
        duration: options.duration ?? DEFAULT_DURATION,
      }
      setToasts((current) => {
        const next = [...current, item]
        if (next.length <= MAX_VISIBLE_TOASTS) return next
        // Toast bị loại do vượt giới hạn — clear timer ngay để tránh dregs
        const evicted = next.slice(0, next.length - MAX_VISIBLE_TOASTS)
        for (const old of evicted) {
          const timer = timersRef.current.get(old.id)
          if (timer) {
            clearTimeout(timer)
            timersRef.current.delete(old.id)
          }
        }
        return next.slice(-MAX_VISIBLE_TOASTS)
      })
      const timer = setTimeout(() => dismiss(item.id), item.duration)
      timersRef.current.set(item.id, timer)
    },
    [dismiss],
  )

  // Dọn timer khi unmount
  useEffect(() => {
    const timers = timersRef.current
    return () => {
      timers.forEach((timer) => clearTimeout(timer))
      timers.clear()
    }
  }, [])

  const value = useMemo(() => ({ toast }), [toast])

  return (
    <ToastContext.Provider value={value}>
      {children}
      <ToastViewport toasts={toasts} onDismiss={dismiss} />
    </ToastContext.Provider>
  )
}

function ToastViewport({
  toasts,
  onDismiss,
}: {
  toasts: ToastItem[]
  onDismiss: (id: string) => void
}) {
  if (typeof document === 'undefined') return null

  return createPortal(
    <div
      aria-live="polite"
      aria-atomic="false"
      className="pointer-events-none fixed inset-x-4 top-4 z-[60] flex flex-col items-center gap-2 md:inset-x-auto md:right-4 md:items-end"
    >
      {toasts.map((item) => (
        <div
          key={item.id}
          className={cn(
            'pointer-events-auto flex w-full max-w-sm items-start gap-3 rounded-md border px-4 py-3 shadow-overlay',
            variantClasses[item.variant],
          )}
        >
          {variantIcons[item.variant]}
          <p className="flex-1 text-sm">{item.message}</p>
          <button
            type="button"
            aria-label="Đóng thông báo"
            onClick={() => onDismiss(item.id)}
            className={cn(
              '-m-1.5 inline-flex size-8 shrink-0 items-center justify-center rounded-full text-text-muted',
              'hover:bg-background hover:text-text focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
            )}
          >
            <X aria-hidden="true" className="size-4" />
          </button>
        </div>
      ))}
    </div>,
    document.body,
  )
}
