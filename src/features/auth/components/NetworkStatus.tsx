import { ShieldCheck, Wifi } from 'lucide-react'

import { cn } from '@/lib/cn'

/**
 * Trạng thái mạng nội bộ / bảo mật phiên.
 * Không chỉ dùng màu: luôn có icon + text.
 */
export function NetworkStatus({ className }: { className?: string }) {
  return (
    <span
      className={cn(
        'inline-flex items-center gap-1.5 rounded-full bg-teal/10 px-3 py-1 text-xs font-semibold text-teal',
        className,
      )}
    >
      <Wifi aria-hidden="true" className="size-3.5" />
      Mạng nội bộ ổn định
      <span aria-hidden="true" className="mx-1 h-3 w-px bg-teal/40" />
      <ShieldCheck aria-hidden="true" className="size-3.5" />
      256-Bit SSL
    </span>
  )
}
