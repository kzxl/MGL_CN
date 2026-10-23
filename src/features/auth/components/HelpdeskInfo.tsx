import { Clock, Mail, Phone } from 'lucide-react'

/** Khu vực hỗ trợ truy cập — theo screen.png đăng nhập. */
export function HelpdeskInfo() {
  return (
    <section aria-label="Trợ giúp truy cập" className="mt-6 border-t border-border pt-5">
      <h2 className="flex items-center gap-2 text-sm font-semibold text-text">
        <Phone aria-hidden="true" className="size-4 text-primary" />
        Cần trợ giúp truy cập?
      </h2>
      <p className="mt-1.5 text-xs text-text-muted">
        Liên hệ <strong className="text-text">Ban Chuyển đổi số &amp; IT Helpdesk</strong>:
      </p>
      <div className="mt-2 flex flex-wrap gap-2 text-xs">
        <span className="inline-flex items-center gap-1.5 rounded-sm bg-background px-2.5 py-1.5 text-text-muted">
          <Phone aria-hidden="true" className="size-3.5 text-primary" />
          Hotline: <strong className="text-text">Ext: 8888</strong>
        </span>
        <span className="inline-flex items-center gap-1.5 rounded-sm bg-background px-2.5 py-1.5 text-text-muted">
          <Mail aria-hidden="true" className="size-3.5 text-navy" />
          <a
            href="mailto:helpdesk@mylan.vn"
            className="font-semibold text-text transition-colors hover:text-primary"
          >
            helpdesk@mylan.vn
          </a>
        </span>
      </div>
      <p className="mt-2 flex items-center gap-1.5 text-xs text-text-muted">
        <Clock aria-hidden="true" className="size-3.5 text-teal" />
        Hỗ trợ trực tiếp 24/7 tại Văn phòng Công nghệ cao Long Đức.
      </p>
    </section>
  )
}
