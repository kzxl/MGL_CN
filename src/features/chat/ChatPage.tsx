import { useEffect, useRef, useState } from 'react'
import {
  Download,
  ExternalLink,
  Info,
  Maximize2,
  MessageSquare,
  Minimize2,
  MonitorDown,
  ShieldCheck,
} from 'lucide-react'

import { Badge } from '@/components/ui/Badge'
import { Card } from '@/components/ui/Card'
import { Spinner } from '@/components/ui/Spinner'
import { cn } from '@/lib/cn'
import { CHAT_DOWNLOAD_URL, CHAT_SSO_URL, CHAT_WEB_URL } from './chat-config'

export function ChatPage() {
  const panelRef = useRef<HTMLDivElement>(null)
  const [fullscreen, setFullscreen] = useState(false)
  const [loaded, setLoaded] = useState(false)

  useEffect(() => {
    const onFullscreenChange = () => setFullscreen(Boolean(document.fullscreenElement))
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape' && !document.fullscreenElement) setFullscreen(false)
    }
    document.addEventListener('fullscreenchange', onFullscreenChange)
    document.addEventListener('keydown', onKeyDown)
    return () => {
      document.removeEventListener('fullscreenchange', onFullscreenChange)
      document.removeEventListener('keydown', onKeyDown)
    }
  }, [])

  async function toggleFullscreen() {
    const panel = panelRef.current
    if (!panel) return
    if (document.fullscreenElement) {
      try {
        await document.exitFullscreen()
      } catch {
        setFullscreen(false)
      }
      return
    }
    try {
      if (panel.requestFullscreen) {
        await panel.requestFullscreen()
        return
      }
    } catch {
      // Trình duyệt chặn Fullscreen API — dùng chế độ phủ toàn màn hình bằng CSS.
    }
    setFullscreen((current) => !current)
  }

  return (
    <div className="flex flex-col gap-5 pb-4">
      <section className="relative overflow-hidden rounded-xl bg-gradient-to-br from-primary-strong via-primary to-[#ef786c] px-5 py-6 text-white shadow-card sm:px-8 sm:py-7">
        <div
          aria-hidden="true"
          className="absolute -right-20 -top-24 size-64 rounded-full border-[42px] border-white/10"
        />
        <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
          <div className="max-w-2xl">
            <div className="flex flex-wrap items-center gap-2">
              <Badge variant="primary" className="bg-white/15 text-white">
                <MessageSquare aria-hidden="true" className="mr-1 size-3.5" /> MLG Chat
              </Badge>
              <Badge variant="success" className="bg-white/15 text-white">
                <ShieldCheck aria-hidden="true" className="mr-1 size-3.5" /> Nội bộ Mỹ Lan
              </Badge>
            </div>
            <h1 className="mt-3 font-heading text-3xl font-bold sm:text-4xl">
              Trò chuyện nội bộ Mỹ Lan
            </h1>
            <p className="mt-2 max-w-xl text-sm leading-relaxed text-white/85 sm:text-base">
              Kênh chat tập trung của Tập đoàn Mỹ Lan. Đăng nhập bằng mã nhân viên qua SSO, không
              cần tạo thêm tài khoản.
            </p>
          </div>
          <div className="flex flex-col gap-2 sm:flex-row lg:shrink-0">
            <a
              href={CHAT_SSO_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border-[1.5px] border-white bg-white px-5 text-sm font-bold text-primary-strong transition-colors hover:bg-white/90 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <ExternalLink aria-hidden="true" className="size-4" /> Mở Web Chat
            </a>
            <a
              href={CHAT_DOWNLOAD_URL}
              download
              className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-navy/80 px-5 text-sm font-bold text-white transition-colors hover:bg-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-white"
            >
              <Download aria-hidden="true" className="size-4" /> Tải ứng dụng máy tính
            </a>
          </div>
        </div>
        <div className="relative mt-4 flex flex-wrap gap-2 text-xs text-white/80">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1">
            <MessageSquare aria-hidden="true" className="size-3.5" /> Chat nhóm & cá nhân
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1">
            <ShieldCheck aria-hidden="true" className="size-3.5" /> Bảo mật cao
          </span>
          <span className="inline-flex items-center gap-1.5 rounded-full bg-white/10 px-3 py-1">
            <MonitorDown aria-hidden="true" className="size-3.5" /> Windows .exe
          </span>
        </div>
      </section>

      <Card flush className="overflow-hidden">
        <div
          ref={panelRef}
          data-testid="chat-panel"
          className={cn(
            'flex flex-col bg-surface',
            fullscreen
              ? 'fixed inset-0 z-[100]'
              : 'h-[calc(100vh-theme(spacing.24))] min-h-[520px]',
          )}
        >
          <div className="flex shrink-0 flex-wrap items-center justify-between gap-3 border-b border-border bg-surface px-4 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <MessageSquare aria-hidden="true" className="size-5" />
              </span>
              <div className="min-w-0">
                <h2 className="truncate font-heading text-base font-bold text-navy">MLG Chat</h2>
                <p className="truncate text-xs text-text-muted">
                  SSO bằng mã nhân viên · Kết nối máy chủ nội bộ
                </p>
              </div>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => void toggleFullscreen()}
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                {fullscreen ? (
                  <Minimize2 aria-hidden="true" className="size-4" />
                ) : (
                  <Maximize2 aria-hidden="true" className="size-4" />
                )}
                {fullscreen ? 'Thoát toàn màn hình' : 'Toàn màn hình'}
              </button>
              <a
                href={CHAT_WEB_URL}
                target="_blank"
                rel="noreferrer"
                className="inline-flex min-h-10 items-center justify-center gap-1.5 rounded-lg border border-border bg-background px-3 text-xs font-semibold text-text-muted transition-colors hover:border-primary/40 hover:text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
              >
                <ExternalLink aria-hidden="true" className="size-4" /> Mở tab mới
              </a>
            </div>
          </div>

          <div className="flex shrink-0 items-start gap-2 border-b border-warning/30 bg-warning/10 px-4 py-2 text-xs text-text-muted">
            <Info aria-hidden="true" className="mt-0.5 size-4 shrink-0 text-warning" />
            <p>
              Nếu khung chat bên dưới trống, máy chủ Chat đang chặn nhúng iframe. Hãy dùng{' '}
              <a
                href={CHAT_SSO_URL}
                target="_blank"
                rel="noreferrer"
                className="font-semibold text-navy underline underline-offset-2 hover:text-primary"
              >
                Mở Web Chat
              </a>{' '}
              hoặc ứng dụng Windows.
            </p>
          </div>

          <div className="relative min-h-0 flex-1 bg-white">
            {!loaded && (
              <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-2 bg-white px-4 text-center">
                <Spinner size="md" label="Đang tải MLG Chat" />
                <p className="text-sm font-semibold text-navy">Đang kết nối MLG Chat…</p>
                <p className="max-w-sm text-xs text-text-muted">
                  Nếu khung chat không hiển thị, máy chủ Chat có thể đang chặn nhúng iframe. Hãy
                  dùng nút “Mở Web Chat” ở trên.
                </p>
              </div>
            )}
            <iframe
              title="MLG Chat"
              src={CHAT_WEB_URL}
              onLoad={() => setLoaded(true)}
              allow="clipboard-read; clipboard-write; microphone; camera; fullscreen"
              className="size-full border-0"
            />
          </div>
        </div>
      </Card>
    </div>
  )
}
