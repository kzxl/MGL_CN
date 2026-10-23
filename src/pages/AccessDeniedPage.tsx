import { ShieldX } from 'lucide-react'
import { Link } from 'react-router-dom'

/** Trang hiển thị khi user không có vai trò phù hợp (ví dụ: EMPLOYEE vào /admin). */
export function AccessDeniedPage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-4 text-center">
      <span aria-hidden="true" className="text-error">
        <ShieldX className="size-12" />
      </span>
      <h1 className="font-heading text-2xl font-semibold text-navy">Không có quyền truy cập</h1>
      <p className="max-w-md text-sm text-text-muted">
        Tài khoản của bạn không có vai trò quản trị để xem khu vực này. Nếu bạn cho rằng đây là sai
        sót, vui lòng liên hệ Ban Chuyển đổi số &amp; IT Helpdesk (Ext: 8888).
      </p>
      <Link
        to="/"
        className="mt-2 inline-flex h-12 items-center rounded-lg bg-primary px-6 text-sm font-semibold text-white transition-colors hover:bg-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
      >
        Về trang chủ
      </Link>
    </div>
  )
}
