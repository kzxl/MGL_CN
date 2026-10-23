import { createContext, useContext } from 'react'

export interface ToastOptions {
  variant?: 'success' | 'info' | 'error'
  /** Thời gian hiển thị (ms), mặc định 4000 */
  duration?: number
}

export interface ToastContextValue {
  toast: (message: string, options?: ToastOptions) => void
}

export const ToastContext = createContext<ToastContextValue | null>(null)

export function useToast(): ToastContextValue {
  const context = useContext(ToastContext)
  if (!context) {
    throw new Error('useToast phải được dùng bên trong <ToastProvider>')
  }
  return context
}
