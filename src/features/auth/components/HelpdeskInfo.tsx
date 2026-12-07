import { Mail, ShieldCheck } from 'lucide-react'

/** Footer bảo mật + hỗ trợ truy cập, đặt ngoài card đăng nhập để không chiếm chiều cao form. */
export function HelpdeskInfo() {
  return (
    <footer
      aria-label="Thông tin bảo mật và hỗ trợ truy cập"
      className="mt-3 space-y-1 text-center text-[11px] leading-relaxed text-text-muted"
    >
      <p className="flex flex-wrap items-center justify-center gap-x-1.5 gap-y-0.5">
        <ShieldCheck aria-hidden="true" className="size-3.5 text-teal" />
        Hệ thống bảo mật theo tiêu chuẩn{' '}
        <strong className="font-semibold text-text">ISO/IEC 27001:2022</strong>
      </p>
      <p className="flex flex-wrap items-center justify-center gap-x-2 gap-y-0.5">
        <span>Cần trợ giúp truy cập?</span>
        <span aria-hidden="true" className="text-border">
          ·
        </span>
        <a
          href="mailto:mlg.it@mylangroup.com"
          className="inline-flex items-center gap-1 font-semibold text-text transition-colors hover:text-primary"
        >
          <Mail aria-hidden="true" className="size-3.5 text-navy" />
          mlg.it@mylangroup.com
        </a>
        <span aria-hidden="true" className="text-border">
          ·
        </span>
        <span>Hỗ trợ 24/7</span>
      </p>
    </footer>
  )
}
