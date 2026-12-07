import * as DialogPrimitive from '@radix-ui/react-dialog'
import { ExternalLink, MessageSquare, X } from 'lucide-react'
import { useState } from 'react'
import { Link } from 'react-router-dom'

import { useNavigationItemVisible } from '@/features/navigation/navigation-config'
import { cn } from '@/lib/cn'
import { CHAT_SSO_URL, CHAT_WEB_URL } from './chat-config'

export interface ChatLauncherProps {
  className?: string
}

/**
 * Nút MLG Chat trên header và drawer hội thoại kiểu Messenger.
 * Danh sách hội thoại/trạng thái online do Mattermost trong iframe hiển thị.
 */
export function ChatLauncher({ className }: ChatLauncherProps) {
  const [open, setOpen] = useState(false)
  const visible = useNavigationItemVisible('chat')

  if (!visible) return null

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger asChild>
        <button
          type="button"
          aria-label="MLG Chat"
          title="MLG Chat"
          className={cn(
            'inline-flex size-11 items-center justify-center rounded-full text-navy transition-colors hover:bg-navy/5',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
            className,
          )}
        >
          <MessageSquare aria-hidden="true" className="size-5" />
        </button>
      </DialogPrimitive.Trigger>

      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-overlay/40 backdrop-blur-[1px]" />
        <DialogPrimitive.Content className="fixed right-0 top-0 z-50 flex h-dvh w-full max-w-[420px] flex-col border-l border-border bg-surface shadow-overlay focus:outline-none">
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-4 py-3">
            <div className="flex min-w-0 items-start gap-2.5">
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <MessageSquare aria-hidden="true" className="size-5" />
              </span>
              <div className="min-w-0">
                <DialogPrimitive.Title className="font-heading text-lg font-bold text-navy">
                  Đoạn chat
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="text-xs text-text-muted">
                  MLG Chat · Nội bộ Mỹ Lan
                </DialogPrimitive.Description>
              </div>
            </div>
            <DialogPrimitive.Close
              aria-label="Đóng đoạn chat"
              className="inline-flex size-10 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-background hover:text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <X aria-hidden="true" className="size-5" />
            </DialogPrimitive.Close>
          </div>

          <div className="shrink-0 border-b border-warning/30 bg-warning/10 px-4 py-2 text-xs text-text-muted">
            Hội thoại và trạng thái online hiển thị trong khung MLG Chat. Nếu khung trống, máy chủ
            Chat đang chặn nhúng iframe — hãy dùng “Mở tab mới”.
          </div>

          <div className="min-h-0 flex-1 bg-white">
            <iframe
              title="MLG Chat"
              src={CHAT_WEB_URL}
              allow="clipboard-read; clipboard-write; microphone; camera; fullscreen"
              className="size-full border-0"
            />
          </div>

          <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border px-3 py-2">
            <Link
              to="/chat"
              onClick={() => setOpen(false)}
              className="inline-flex min-h-10 items-center rounded-lg px-3 text-xs font-semibold text-text-muted transition-colors hover:bg-background hover:text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              Trang Chat
            </Link>
            <a
              href={CHAT_SSO_URL}
              target="_blank"
              rel="noreferrer"
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-primary px-3 text-xs font-bold text-white transition-colors hover:bg-primary-strong focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <ExternalLink aria-hidden="true" className="size-4" /> Mở tab mới
            </a>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
