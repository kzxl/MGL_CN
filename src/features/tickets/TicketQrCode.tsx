import { QRCodeSVG } from 'qrcode.react'

import { buildQrPayload } from '@/features/events/registration/registration-types'
import { cn } from '@/lib/cn'

export interface TicketQrCodeProps {
  ticketId: string
  /** Mã hiển thị bên dưới QR */
  ticketCode: string
  className?: string
}

/**
 * QR check-in thật (qrcode.react — SVG, có type support).
 * Payload chỉ chứa ticketId theo chuẩn mylan-connect://ticket/{ticketId}.
 */
export function TicketQrCode({ ticketId, ticketCode, className }: TicketQrCodeProps) {
  const payload = buildQrPayload(ticketId)
  return (
    <div className={cn('flex flex-col items-center gap-2', className)}>
      <div
        className="rounded-lg border border-border bg-white p-3 shadow-card"
        role="img"
        aria-label={`Mã QR check-in cho vé ${ticketCode}`}
      >
        <QRCodeSVG value={payload} size={176} level="M" marginSize={1} />
      </div>
      <p className="text-center text-xs leading-relaxed text-text-muted">
        Đưa mã này cho nhân viên check-in tại sảnh. Mã chỉ chứa định danh vé, không có thông tin cá
        nhân.
      </p>
    </div>
  )
}
