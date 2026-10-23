import { Link } from 'react-router-dom'

/** Trang 404 cho route không tồn tại. */
export function NotFoundPage() {
  return (
    <div className="flex min-h-dvh flex-col items-center justify-center gap-4 bg-background px-4 text-center">
      <p className="font-heading text-6xl font-bold text-primary" aria-hidden="true">
        404
      </p>
      <h1 className="font-heading text-2xl font-semibold text-navy">Không tìm thấy trang</h1>
      <p className="max-w-md text-sm text-text-muted">
        Đường dẫn bạn truy cập không tồn tại hoặc đã được di chuyển.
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
