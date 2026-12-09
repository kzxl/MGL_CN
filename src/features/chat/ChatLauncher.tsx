import * as DialogPrimitive from '@radix-ui/react-dialog'
import { Hash, Headset, MessageSquare, Users, X } from 'lucide-react'
import { useState } from 'react'
import { Link, useNavigate } from 'react-router-dom'

import { useChatRooms, useSupportThreads } from '@/features/chat/chat-query'
import { useNavigationItemVisible } from '@/features/navigation/navigation-config'
import { cn } from '@/lib/cn'

export interface ChatLauncherProps {
  className?: string
}

/**
 * Nút Nhóm chat CLB & Hỗ trợ trên header và drawer danh sách hội thoại nhanh.
 */
export function ChatLauncher({ className }: ChatLauncherProps) {
  const [open, setOpen] = useState(false)
  const visible = useNavigationItemVisible('chat')
  const navigate = useNavigate()
  const roomsQuery = useChatRooms()
  const supportQuery = useSupportThreads()

  if (!visible) return null

  const rooms = roomsQuery.data?.rooms ?? []
  const supportUnread = supportQuery.data?.totalUnread ?? 0
  const isAdminSupport = supportQuery.data?.isAdminView ?? false
  const totalUnread = (roomsQuery.data?.totalUnread ?? 0) + supportUnread

  return (
    <DialogPrimitive.Root open={open} onOpenChange={setOpen}>
      <DialogPrimitive.Trigger asChild>
        <button
          type="button"
          aria-label="MLG Chat"
          title="Nhóm chat CLB & Hỗ trợ"
          className={cn(
            'relative inline-flex size-11 items-center justify-center rounded-full text-navy transition-colors hover:bg-navy/5',
            'focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary',
            className,
          )}
        >
          <MessageSquare aria-hidden="true" className="size-5" />
          {totalUnread > 0 && (
            <span className="absolute right-1.5 top-1.5 inline-flex min-w-4 items-center justify-center rounded-full bg-primary px-1 text-[10px] font-bold leading-4 text-white">
              {totalUnread > 99 ? '99+' : totalUnread}
            </span>
          )}
        </button>
      </DialogPrimitive.Trigger>

      <DialogPrimitive.Portal>
        <DialogPrimitive.Overlay className="fixed inset-0 z-50 bg-overlay/40 backdrop-blur-[1px]" />
        <DialogPrimitive.Content className="fixed right-0 top-0 z-50 flex h-dvh w-full max-w-[400px] flex-col border-l border-border bg-surface shadow-overlay focus:outline-none">
          <div className="flex shrink-0 items-start justify-between gap-3 border-b border-border px-4 py-3">
            <div className="flex min-w-0 items-start gap-2.5">
              <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                <MessageSquare aria-hidden="true" className="size-5" />
              </span>
              <div className="min-w-0">
                <DialogPrimitive.Title className="font-heading text-lg font-bold text-navy">
                  Nhóm chat CLB & Hỗ trợ
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="text-xs text-text-muted">
                  Trò chuyện CLB & kết nối trực tiếp Quản trị viên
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

          <div className="min-h-0 flex-1 space-y-3 overflow-y-auto p-3">
            {/* Lối vào nhanh Kênh Hỗ trợ trực tiếp */}
            <button
              type="button"
              onClick={() => {
                setOpen(false)
                void navigate('/chat?support=1')
              }}
              className="flex w-full items-center gap-3 rounded-xl border border-teal/30 bg-teal/5 p-3 text-left transition-colors hover:bg-teal/10"
            >
              <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal text-white">
                <Headset aria-hidden="true" className="size-5" />
              </span>
              <div className="min-w-0 flex-1">
                <div className="flex items-center justify-between gap-2">
                  <p className="truncate text-sm font-bold text-navy">
                    {isAdminSupport ? 'Hộp thư Hỗ trợ nhân viên' : 'Hỗ trợ trực tiếp (Chat Admin)'}
                  </p>
                  {supportUnread > 0 && (
                    <span className="inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-[11px] font-bold text-white">
                      {supportUnread > 99 ? '99+' : supportUnread}
                    </span>
                  )}
                </div>
                <p className="mt-0.5 truncate text-xs text-text-muted">
                  {isAdminSupport
                    ? 'Xem và phản hồi trực tiếp yêu cầu của nhân viên'
                    : 'Nhắn trực tiếp cho Quản trị viên để được xử lý ngay'}
                </p>
              </div>
            </button>

            {rooms.length === 0 ? (
              <div className="flex flex-col items-center justify-center px-4 py-8 text-center">
                <Users aria-hidden="true" className="size-8 text-text-muted/60" />
                <p className="mt-2.5 text-sm font-bold text-navy">Chưa có nhóm chat CLB nào</p>
                <p className="mt-1 text-xs text-text-muted">
                  Hãy tham gia một Câu lạc bộ để mở khóa nhóm chat chung với các thành viên.
                </p>
                <Link
                  to="/clubs"
                  onClick={() => setOpen(false)}
                  className="mt-4 inline-flex min-h-10 items-center rounded-lg bg-primary px-4 text-xs font-bold text-white hover:bg-primary-strong"
                >
                  Khám phá CLB
                </Link>
              </div>
            ) : (
              <div className="space-y-1.5">
                <p className="px-1 text-[11px] font-bold uppercase tracking-wide text-text-muted">
                  Nhóm chat Câu lạc bộ
                </p>
                {rooms.map((room) => (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => {
                      setOpen(false)
                      void navigate(`/chat?club=${room.clubId}&room=${room.id}`)
                    }}
                    className="flex w-full items-start gap-3 rounded-xl border border-transparent p-2.5 text-left transition-colors hover:border-border hover:bg-background"
                  >
                    {room.clubLogoUrl ? (
                      <img
                        src={room.clubLogoUrl}
                        alt=""
                        className="size-10 shrink-0 rounded-xl border border-border bg-white object-cover"
                      />
                    ) : (
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Hash aria-hidden="true" className="size-5" />
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="truncate text-sm font-bold text-navy">{room.clubName}</p>
                        {room.unreadCount > 0 && (
                          <span className="inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-[11px] font-bold text-white">
                            {room.unreadCount > 99 ? '99+' : room.unreadCount}
                          </span>
                        )}
                      </div>
                      <p className="truncate text-xs font-semibold text-primary-strong">
                        #{room.name}
                      </p>
                      <p className="mt-0.5 truncate text-xs text-text-muted">
                        {room.lastMessage
                          ? `${room.lastMessage.senderName}: ${room.lastMessage.content}`
                          : 'Chưa có tin nhắn nào'}
                      </p>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border px-3 py-2.5">
            <Link
              to="/clubs"
              onClick={() => setOpen(false)}
              className="inline-flex min-h-10 items-center rounded-lg px-3 text-xs font-semibold text-text-muted transition-colors hover:bg-background hover:text-navy"
            >
              Câu lạc bộ
            </Link>
            <Link
              to="/chat"
              onClick={() => setOpen(false)}
              className="inline-flex min-h-10 items-center gap-1.5 rounded-lg bg-primary px-4 text-xs font-bold text-white transition-colors hover:bg-primary-strong"
            >
              <MessageSquare aria-hidden="true" className="size-4" /> Mở trang Chat
            </Link>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}
