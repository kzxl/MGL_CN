import * as DialogPrimitive from '@radix-ui/react-dialog'
import {
  ArrowLeft,
  Hash,
  Headset,
  ImagePlus,
  Loader2,
  MessageSquare,
  Search,
  Send,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { Link } from 'react-router-dom'

import { ImageLightbox, type LightboxImage } from '@/components/ui/ImageLightbox'
import { useToast } from '@/components/ui/toast-context'
import {
  useChatMessages,
  useChatRooms,
  useDirectChatUsers,
  useDirectMessages,
  useDirectThreads,
  useSendChatMessage,
  useSendDirectMessage,
  useSendSupportMessage,
  useStartDirectThread,
  useSupportMessages,
  useSupportThreads,
} from '@/features/chat/chat-query'
import { uploadChatImage } from '@/features/chat/chat-service'
import {
  ChatEmojiStickerPicker,
  StickerBubble,
} from '@/features/chat/ChatEmojiStickerPicker'
import {
  encodeSticker,
  formatChatPreview,
  parseStickerMessage,
} from '@/features/chat/chat-stickers'
import type { ClubChatRoom, DirectThread, SupportThread } from '@/features/chat/chat-types'
import { useNavigationItemVisible } from '@/features/navigation/navigation-config'
import { extractPastedImageFile } from '@/lib/clipboard-image'
import { cn } from '@/lib/cn'

export interface ChatLauncherProps {
  className?: string
}

type DrawerView =
  | { type: 'list' }
  | { type: 'support-list' }
  | { type: 'new-direct' }
  | { type: 'club'; roomId: string }
  | { type: 'direct'; threadId: string; partnerName?: string; partnerDepartment?: string }
  | { type: 'support'; threadId: string }

function formatChatTime(iso: string) {
  try {
    return new Intl.DateTimeFormat('vi-VN', {
      timeZone: 'Asia/Ho_Chi_Minh',
      hour: '2-digit',
      minute: '2-digit',
    }).format(new Date(iso))
  } catch {
    return ''
  }
}

function initials(name: string) {
  const parts = name.trim().split(/\s+/)
  if (parts.length === 0) return 'ML'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0]}${parts[parts.length - 1][0]}`.toUpperCase()
}

/**
 * Nút Nhóm chat CLB, Tin nhắn riêng (1-1) & Hỗ trợ trên header và drawer trò chuyện trực tiếp bên phải.
 */
export function ChatLauncher({ className }: ChatLauncherProps) {
  const [open, setOpen] = useState(false)
  const [view, setView] = useState<DrawerView>({ type: 'list' })
  const [userSearch, setUserSearch] = useState('')
  const { toast } = useToast()
  const visible = useNavigationItemVisible('chat')
  const roomsQuery = useChatRooms()
  const directQuery = useDirectThreads()
  const supportQuery = useSupportThreads()
  const startDirectMutation = useStartDirectThread()
  const directUsersQuery = useDirectChatUsers(userSearch, open && view.type === 'new-direct')

  if (!visible) return null

  const rooms = roomsQuery.data?.rooms ?? []
  const directThreads = directQuery.data?.threads ?? []
  const supportThreads = supportQuery.data?.threads ?? []
  const directUnread = directQuery.data?.totalUnread ?? 0
  const supportUnread = supportQuery.data?.totalUnread ?? 0
  const isAdminSupport = supportQuery.data?.isAdminView ?? false
  const totalUnread = (roomsQuery.data?.totalUnread ?? 0) + directUnread + supportUnread

  const activeRoom =
    view.type === 'club' ? rooms.find((item) => item.id === view.roomId) ?? null : null
  const activeDirectThread =
    view.type === 'direct'
      ? directThreads.find((item) => item.id === view.threadId) ?? null
      : null
  const activeSupportThread =
    view.type === 'support'
      ? supportThreads.find((item) => item.id === view.threadId) ?? null
      : null

  const fullPageHref =
    view.type === 'club' && activeRoom
      ? `/chat?club=${activeRoom.clubId}&room=${activeRoom.id}`
      : view.type === 'direct'
        ? `/chat?dm=${view.threadId}`
        : view.type === 'support'
          ? `/chat?support=1&thread=${view.threadId}`
          : view.type === 'support-list'
            ? '/chat?support=1'
            : '/chat'

  function handleOpenSupport() {
    if (isAdminSupport) {
      setView({ type: 'support-list' })
    } else if (supportThreads[0]) {
      setView({ type: 'support', threadId: supportThreads[0].id })
    } else {
      setView({ type: 'support-list' })
    }
  }

  function handleStartDirect(userId: string) {
    startDirectMutation.mutate(userId, {
      onSuccess: (thread) => {
        setUserSearch('')
        setView({
          type: 'direct',
          threadId: thread.id,
          partnerName: thread.partnerName,
          partnerDepartment: thread.partnerDepartment,
        })
      },
      onError: (err) => {
        toast(err instanceof Error ? err.message : 'Không thể bắt đầu cuộc trò chuyện.', {
          variant: 'error',
        })
      },
    })
  }

  return (
    <DialogPrimitive.Root
      open={open}
      onOpenChange={(next) => {
        setOpen(next)
        if (!next) {
          setView({ type: 'list' })
          setUserSearch('')
        }
      }}
    >
      <DialogPrimitive.Trigger asChild>
        <button
          type="button"
          aria-label="MLG Chat"
          title="Trò chuyện CLB, Tin nhắn riêng & Hỗ trợ"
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
        <DialogPrimitive.Content className="fixed right-0 top-0 z-50 flex h-dvh w-full max-w-[440px] flex-col border-l border-border bg-surface shadow-overlay focus:outline-none">
          {/* Header */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-b border-border px-3.5 py-3">
            <div className="flex min-w-0 items-center gap-2.5">
              {view.type !== 'list' ? (
                <button
                  type="button"
                  aria-label="Quay lại danh sách"
                  onClick={() => {
                    if (view.type === 'support' && isAdminSupport) {
                      setView({ type: 'support-list' })
                    } else {
                      setView({ type: 'list' })
                    }
                  }}
                  className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-navy transition-colors hover:bg-background"
                >
                  <ArrowLeft aria-hidden="true" className="size-5" />
                </button>
              ) : (
                <span className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg bg-primary/10 text-primary">
                  <MessageSquare aria-hidden="true" className="size-5" />
                </span>
              )}

              <div className="min-w-0">
                <DialogPrimitive.Title className="truncate font-heading text-base font-bold text-navy sm:text-lg">
                  {view.type === 'club' && activeRoom
                    ? activeRoom.clubName
                    : view.type === 'direct'
                      ? activeDirectThread?.partnerName ?? view.partnerName ?? 'Tin nhắn riêng'
                      : view.type === 'new-direct'
                        ? 'Nhắn tin riêng với đồng nghiệp'
                        : view.type === 'support'
                          ? isAdminSupport
                            ? activeSupportThread?.employeeName ?? 'Hỗ trợ nhân viên'
                            : 'Hỗ trợ trực tiếp (Admin)'
                          : view.type === 'support-list'
                            ? 'Hộp thư Hỗ trợ nhân viên'
                            : 'MLG Chat & Hỗ trợ'}
                </DialogPrimitive.Title>
                <DialogPrimitive.Description className="truncate text-xs text-text-muted">
                  {view.type === 'club' && activeRoom
                    ? `#${activeRoom.name} · ${activeRoom.memberCount} thành viên`
                    : view.type === 'direct'
                      ? activeDirectThread
                        ? `${activeDirectThread.partnerEmployeeId} · ${activeDirectThread.partnerDepartment}`
                        : view.partnerDepartment || 'Trò chuyện riêng 1-1'
                      : view.type === 'new-direct'
                        ? 'Tìm theo tên, mã nhân viên hoặc phòng ban'
                        : view.type === 'support'
                          ? isAdminSupport
                            ? `${activeSupportThread?.department ?? ''} · ${activeSupportThread?.employeeId ?? ''}`
                            : 'Nhắn trực tiếp cho Quản trị viên'
                          : view.type === 'support-list'
                            ? `${supportThreads.length} cuộc hội thoại hỗ trợ`
                            : 'Chat riêng 1-1, nhóm CLB & hỗ trợ nhân viên'}
                </DialogPrimitive.Description>
              </div>
            </div>
            <DialogPrimitive.Close
              aria-label="Đóng đoạn chat"
              className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-background hover:text-navy focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-primary"
            >
              <X aria-hidden="true" className="size-5" />
            </DialogPrimitive.Close>
          </div>

          {/* Body */}
          {view.type === 'list' && (
            <div className="min-h-0 flex-1 space-y-4 overflow-y-auto p-3">
              {/* Hỗ trợ trực tiếp */}
              <button
                type="button"
                onClick={handleOpenSupport}
                className="flex w-full items-center gap-3 rounded-xl border border-teal/30 bg-teal/5 p-3 text-left transition-colors hover:bg-teal/10"
              >
                <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal text-white">
                  <Headset aria-hidden="true" className="size-5" />
                </span>
                <div className="min-w-0 flex-1">
                  <div className="flex items-center justify-between gap-2">
                    <p className="truncate text-sm font-bold text-navy">
                      {isAdminSupport
                        ? 'Hộp thư Hỗ trợ nhân viên'
                        : 'Hỗ trợ trực tiếp (Chat Admin)'}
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

              {/* Tin nhắn riêng 1-1 */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between px-1">
                  <p className="text-[11px] font-bold uppercase tracking-wide text-text-muted">
                    Tin nhắn riêng (1-1)
                  </p>
                  <button
                    type="button"
                    onClick={() => setView({ type: 'new-direct' })}
                    className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-1 text-[11px] font-bold text-primary-strong transition-colors hover:bg-primary/20"
                  >
                    <UserPlus aria-hidden="true" className="size-3.5" />
                    Nhắn tin mới
                  </button>
                </div>
                {directThreads.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => setView({ type: 'new-direct' })}
                    className="flex w-full items-center gap-3 rounded-xl border border-dashed border-border bg-background/50 p-3 text-left transition-colors hover:border-primary/40 hover:bg-background"
                  >
                    <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-primary/10 text-primary">
                      <UserPlus aria-hidden="true" className="size-4" />
                    </span>
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold text-navy">Tìm đồng nghiệp để nhắn tin</p>
                      <p className="text-[11px] text-text-muted">
                        Trao đổi công việc và gửi ảnh nhanh 1-1 với nhân viên Mỹ Lan
                      </p>
                    </div>
                  </button>
                ) : (
                  directThreads.map((thread) => (
                    <DirectThreadRow
                      key={thread.id}
                      thread={thread}
                      onSelect={() =>
                        setView({
                          type: 'direct',
                          threadId: thread.id,
                          partnerName: thread.partnerName,
                          partnerDepartment: thread.partnerDepartment,
                        })
                      }
                    />
                  ))
                )}
              </div>

              {/* Nhóm chat Câu lạc bộ */}
              {rooms.length === 0 ? (
                <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-border px-4 py-6 text-center">
                  <Users aria-hidden="true" className="size-7 text-text-muted/60" />
                  <p className="mt-2 text-xs font-bold text-navy">Chưa có nhóm chat CLB nào</p>
                  <p className="mt-0.5 text-[11px] text-text-muted">
                    Tham gia một Câu lạc bộ để mở khóa nhóm chat chung.
                  </p>
                </div>
              ) : (
                <div className="space-y-1.5">
                  <p className="px-1 text-[11px] font-bold uppercase tracking-wide text-text-muted">
                    Nhóm chat Câu lạc bộ
                  </p>
                  {rooms.map((room) => (
                    <RoomRow
                      key={room.id}
                      room={room}
                      onSelect={() => setView({ type: 'club', roomId: room.id })}
                    />
                  ))}
                </div>
              )}
            </div>
          )}

          {view.type === 'new-direct' && (
            <div className="flex min-h-0 flex-1 flex-col">
              <div className="shrink-0 border-b border-border p-3">
                <div className="relative">
                  <Search
                    aria-hidden="true"
                    className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted"
                  />
                  <input
                    type="text"
                    autoFocus
                    value={userSearch}
                    onChange={(e) => setUserSearch(e.target.value)}
                    placeholder="Nhập tên, mã NV hoặc phòng ban…"
                    className="h-10 w-full rounded-xl border border-border bg-background pl-9 pr-3 text-sm text-navy outline-none focus:border-primary"
                  />
                </div>
              </div>
              <div className="min-h-0 flex-1 space-y-1 overflow-y-auto p-3">
                {directUsersQuery.isLoading ? (
                  <div className="flex items-center justify-center py-10 text-xs text-text-muted">
                    <Loader2 aria-hidden="true" className="mr-2 size-4 animate-spin" />
                    Đang tìm đồng nghiệp…
                  </div>
                ) : (directUsersQuery.data ?? []).length === 0 ? (
                  <p className="py-10 text-center text-xs text-text-muted">
                    Không tìm thấy nhân viên phù hợp.
                  </p>
                ) : (
                  (directUsersQuery.data ?? []).map((colleague) => (
                    <button
                      key={colleague.id}
                      type="button"
                      disabled={startDirectMutation.isPending}
                      onClick={() => handleStartDirect(colleague.id)}
                      className="flex w-full items-center gap-3 rounded-xl p-2.5 text-left transition-colors hover:bg-background disabled:opacity-60"
                    >
                      {colleague.avatarUrl ? (
                        <img
                          src={colleague.avatarUrl}
                          alt=""
                          className="size-10 shrink-0 rounded-full border border-border object-cover"
                        />
                      ) : (
                        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-navy/10 text-xs font-bold text-navy">
                          {initials(colleague.fullName)}
                        </span>
                      )}
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <p className="truncate text-sm font-bold text-navy">
                            {colleague.fullName}
                          </p>
                          {colleague.sharedClubName && (
                            <span className="shrink-0 rounded-full bg-primary/10 px-2 py-0.5 text-[10px] font-bold text-primary-strong">
                              Cùng CLB · {colleague.sharedClubName}
                            </span>
                          )}
                        </div>
                        <p className="truncate text-xs text-text-muted">
                          {colleague.employeeId} · {colleague.department}
                        </p>
                      </div>
                    </button>
                  ))
                )}
              </div>
            </div>
          )}

          {view.type === 'support-list' && (
            <div className="min-h-0 flex-1 space-y-1.5 overflow-y-auto p-3">
              {supportThreads.length === 0 ? (
                <div className="flex flex-col items-center justify-center px-4 py-12 text-center">
                  <Headset aria-hidden="true" className="size-8 text-teal/60" />
                  <p className="mt-2.5 text-sm font-bold text-navy">Chưa có yêu cầu hỗ trợ nào</p>
                  <p className="mt-1 text-xs text-text-muted">
                    Khi nhân viên gửi tin nhắn hỗ trợ, cuộc hội thoại sẽ hiển thị tại đây.
                  </p>
                </div>
              ) : (
                supportThreads.map((thread) => (
                  <SupportThreadRow
                    key={thread.id}
                    thread={thread}
                    onSelect={() => setView({ type: 'support', threadId: thread.id })}
                  />
                ))
              )}
            </div>
          )}

          {view.type === 'club' && <InlineClubChat roomId={view.roomId} />}

          {view.type === 'direct' && <InlineDirectChat threadId={view.threadId} />}

          {view.type === 'support' && <InlineSupportChat threadId={view.threadId} />}

          {/* Footer */}
          <div className="flex shrink-0 items-center justify-between gap-2 border-t border-border px-3 py-2.5">
            <Link
              to="/clubs"
              onClick={() => setOpen(false)}
              className="inline-flex min-h-9 items-center rounded-lg px-3 text-xs font-semibold text-text-muted transition-colors hover:bg-background hover:text-navy"
            >
              Câu lạc bộ
            </Link>
            <Link
              to={fullPageHref}
              onClick={() => setOpen(false)}
              className="inline-flex min-h-9 items-center gap-1.5 rounded-lg bg-primary px-3.5 text-xs font-bold text-white transition-colors hover:bg-primary-strong"
            >
              <MessageSquare aria-hidden="true" className="size-4" /> Mở trang Chat
            </Link>
          </div>
        </DialogPrimitive.Content>
      </DialogPrimitive.Portal>
    </DialogPrimitive.Root>
  )
}

function RoomRow({ room, onSelect }: { room: ClubChatRoom; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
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
        <p className="truncate text-xs font-semibold text-primary-strong">#{room.name}</p>
        <p className="mt-0.5 truncate text-xs text-text-muted">
          {room.lastMessage
            ? `${room.lastMessage.senderName}: ${formatChatPreview(room.lastMessage.content, room.lastMessage.hasImage)}`
            : 'Chưa có tin nhắn nào'}
        </p>
      </div>
    </button>
  )
}

function DirectThreadRow({ thread, onSelect }: { thread: DirectThread; onSelect: () => void }) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="flex w-full items-start gap-3 rounded-xl border border-transparent p-2.5 text-left transition-colors hover:border-border hover:bg-background"
    >
      {thread.partnerAvatarUrl ? (
        <img
          src={thread.partnerAvatarUrl}
          alt=""
          className="size-10 shrink-0 rounded-full border border-border object-cover"
        />
      ) : (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-navy/10 text-xs font-bold text-navy">
          {initials(thread.partnerName)}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm font-bold text-navy">{thread.partnerName}</p>
          {thread.unreadCount > 0 && (
            <span className="inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-[11px] font-bold text-white">
              {thread.unreadCount > 99 ? '99+' : thread.unreadCount}
            </span>
          )}
        </div>
        <p className="truncate text-[11px] text-text-muted">{thread.partnerDepartment}</p>
        <p className="mt-0.5 truncate text-xs text-text-muted">
          {thread.lastMessage
            ? `${thread.lastMessage.senderName}: ${formatChatPreview(thread.lastMessage.content, thread.lastMessage.hasImage)}`
            : 'Bắt đầu trò chuyện'}
        </p>
      </div>
    </button>
  )
}

function SupportThreadRow({
  thread,
  onSelect,
}: {
  thread: SupportThread
  onSelect: () => void
}) {
  return (
    <button
      type="button"
      onClick={onSelect}
      className="flex w-full items-start gap-3 rounded-xl border border-transparent p-2.5 text-left transition-colors hover:border-border hover:bg-background"
    >
      {thread.avatarUrl ? (
        <img
          src={thread.avatarUrl}
          alt=""
          className="size-10 shrink-0 rounded-full border border-border object-cover"
        />
      ) : (
        <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-teal/15 text-xs font-bold text-teal">
          {initials(thread.employeeName)}
        </span>
      )}
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="truncate text-sm font-bold text-navy">{thread.employeeName}</p>
          {thread.unreadCount > 0 && (
            <span className="inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-[11px] font-bold text-white">
              {thread.unreadCount > 99 ? '99+' : thread.unreadCount}
            </span>
          )}
        </div>
        <p className="truncate text-[11px] text-text-muted">
          {thread.employeeId} · {thread.department}
        </p>
        <p className="mt-0.5 truncate text-xs text-text-muted">
          {thread.lastMessage
            ? `${thread.lastMessage.senderName}: ${formatChatPreview(thread.lastMessage.content, thread.lastMessage.hasImage)}`
            : 'Chưa có tin nhắn nào'}
        </p>
      </div>
    </button>
  )
}

function InlineClubChat({ roomId }: { roomId: string }) {
  const { toast } = useToast()
  const messagesQuery = useChatMessages(roomId)
  const sendMutation = useSendChatMessage(roomId)
  const messages = (messagesQuery.data?.messages ?? []).filter((m) => !m.deletedAt)

  return (
    <InlineChatContainer
      loading={messagesQuery.isLoading}
      sending={sendMutation.isPending}
      emptyText="Chưa có tin nhắn nào trong nhóm. Hãy gửi lời chào đầu tiên!"
      messages={messages.map((m) => ({
        id: m.id,
        senderName: m.senderName,
        senderAvatarUrl: m.senderAvatarUrl,
        senderBadge:
          m.senderClubRole === 'LEADER'
            ? 'Trưởng CLB'
            : m.senderClubRole === 'DEPUTY'
              ? 'Phó CLB'
              : null,
        content: m.content,
        imageUrl: m.imageUrl,
        createdAt: m.createdAt,
        isMine: m.isMine,
      }))}
      onSend={(content, imageUrl, onDone) => {
        sendMutation.mutate(
          { content, imageUrl },
          {
            onSuccess: onDone,
            onError: (err) =>
              toast(err instanceof Error ? err.message : 'Không thể gửi tin nhắn.', {
                variant: 'error',
              }),
          },
        )
      }}
    />
  )
}

function InlineDirectChat({ threadId }: { threadId: string }) {
  const { toast } = useToast()
  const messagesQuery = useDirectMessages(threadId)
  const sendMutation = useSendDirectMessage(threadId)
  const messages = messagesQuery.data?.messages ?? []

  return (
    <InlineChatContainer
      loading={messagesQuery.isLoading}
      sending={sendMutation.isPending}
      emptyText="Hãy gửi tin nhắn đầu tiên để bắt đầu trò chuyện riêng!"
      messages={messages.map((m) => ({
        id: m.id,
        senderName: m.senderName,
        senderAvatarUrl: m.senderAvatarUrl,
        senderBadge: null,
        content: m.content,
        imageUrl: m.imageUrl,
        createdAt: m.createdAt,
        isMine: m.isMine,
      }))}
      onSend={(content, imageUrl, onDone) => {
        sendMutation.mutate(
          { content, imageUrl },
          {
            onSuccess: onDone,
            onError: (err) =>
              toast(err instanceof Error ? err.message : 'Không thể gửi tin nhắn.', {
                variant: 'error',
              }),
          },
        )
      }}
    />
  )
}

function InlineSupportChat({ threadId }: { threadId: string }) {
  const { toast } = useToast()
  const messagesQuery = useSupportMessages(threadId)
  const sendMutation = useSendSupportMessage(threadId)
  const messages = messagesQuery.data?.messages ?? []

  return (
    <InlineChatContainer
      loading={messagesQuery.isLoading}
      sending={sendMutation.isPending}
      emptyText="Gửi tin nhắn đầu tiên để kết nối trực tiếp với Quản trị viên!"
      messages={messages.map((m) => ({
        id: m.id,
        senderName: m.senderName,
        senderAvatarUrl: m.senderAvatarUrl,
        senderBadge: m.senderIsAdmin ? 'Quản trị viên' : null,
        content: m.content,
        imageUrl: m.imageUrl,
        createdAt: m.createdAt,
        isMine: m.isMine,
      }))}
      onSend={(content, imageUrl, onDone) => {
        sendMutation.mutate(
          { content, imageUrl },
          {
            onSuccess: onDone,
            onError: (err) =>
              toast(err instanceof Error ? err.message : 'Không thể gửi tin nhắn hỗ trợ.', {
                variant: 'error',
              }),
          },
        )
      }}
    />
  )
}

interface InlineMessageItem {
  id: string
  senderName: string
  senderAvatarUrl: string | null
  senderBadge: string | null
  content: string
  imageUrl: string | null
  createdAt: string
  isMine: boolean
}

function InlineChatContainer({
  loading,
  sending,
  emptyText,
  messages,
  onSend,
}: {
  loading: boolean
  sending: boolean
  emptyText: string
  messages: InlineMessageItem[]
  onSend: (content: string, imageUrl: string | null, onDone: () => void) => void
}) {
  const { toast } = useToast()
  const [draft, setDraft] = useState('')
  const [imageUrl, setImageUrl] = useState<string | null>(null)
  const [uploading, setUploading] = useState(false)
  const [lightboxImage, setLightboxImage] = useState<LightboxImage | null>(null)
  const scrollContainerRef = useRef<HTMLDivElement>(null)
  const inputRef = useRef<HTMLInputElement>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)
  const lastMessageId = messages[messages.length - 1]?.id ?? ''

  function scrollToBottom() {
    requestAnimationFrame(() => {
      if (scrollContainerRef.current) {
        scrollContainerRef.current.scrollTop = scrollContainerRef.current.scrollHeight
      }
    })
  }

  useEffect(() => {
    scrollToBottom()
  }, [lastMessageId, messages.length])

  // Tự động đưa con trỏ vào ô gõ tin nhắn ngay khi mở phiên chat trong drawer
  useEffect(() => {
    const timer = window.setTimeout(() => {
      inputRef.current?.focus()
    }, 50)
    return () => window.clearTimeout(timer)
  }, [])

  async function uploadImageFile(file: File) {
    setUploading(true)
    try {
      const url = await uploadChatImage(file)
      setImageUrl(url)
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Không thể tải ảnh lên.', { variant: 'error' })
    } finally {
      setUploading(false)
    }
  }

  async function handleFileChange(event: React.ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    await uploadImageFile(file)
  }

  function handlePaste(event: React.ClipboardEvent) {
    const file = extractPastedImageFile(event)
    if (!file) return
    event.preventDefault()
    void uploadImageFile(file)
  }

  function submit(event?: React.FormEvent) {
    event?.preventDefault()
    const trimmed = draft.trim()
    if (!trimmed && !imageUrl) return
    if (sending || uploading) return
    onSend(trimmed, imageUrl, () => {
      setDraft('')
      setImageUrl(null)
      requestAnimationFrame(() => inputRef.current?.focus())
    })
  }

  return (
    <div className="flex min-h-0 flex-1 flex-col" onPaste={handlePaste}>
      <div
        ref={scrollContainerRef}
        className="min-h-0 flex-1 space-y-3 overflow-y-auto px-3.5 py-3"
      >
        {loading ? (
          <div className="flex h-full items-center justify-center py-10 text-xs text-text-muted">
            <Loader2 aria-hidden="true" className="mr-2 size-4 animate-spin" />
            Đang tải tin nhắn…
          </div>
        ) : messages.length === 0 ? (
          <div className="flex h-full items-center justify-center px-4 py-12 text-center text-xs text-text-muted">
            {emptyText}
          </div>
        ) : (
          messages.map((msg) => (
            <div
              key={msg.id}
              className={cn('flex items-end gap-2', msg.isMine ? 'justify-end' : 'justify-start')}
            >
              {!msg.isMine &&
                (msg.senderAvatarUrl ? (
                  <img
                    src={msg.senderAvatarUrl}
                    alt={msg.senderName}
                    className="size-7 shrink-0 rounded-full border border-border object-cover"
                  />
                ) : (
                  <span className="flex size-7 shrink-0 items-center justify-center rounded-full bg-navy/10 text-[10px] font-bold text-navy">
                    {initials(msg.senderName)}
                  </span>
                ))}
              <div
                className={cn(
                  'max-w-[78%] space-y-1',
                  msg.isMine ? 'items-end text-right' : 'items-start text-left',
                )}
              >
                {!msg.isMine && (
                  <div className="flex items-center gap-1.5 px-1">
                    <span className="text-[11px] font-bold text-navy">{msg.senderName}</span>
                    {msg.senderBadge && (
                      <span className="rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary-strong">
                        {msg.senderBadge}
                      </span>
                    )}
                  </div>
                )}
                {(() => {
                  const sticker = !msg.imageUrl ? parseStickerMessage(msg.content) : null
                  if (sticker) {
                    return <StickerBubble sticker={sticker} />
                  }
                  return (
                    <div
                      className={cn(
                        'inline-block rounded-2xl px-3 py-2 text-left text-sm leading-relaxed shadow-2xs',
                        msg.isMine
                          ? 'rounded-br-sm bg-primary text-white'
                          : 'rounded-bl-sm border border-border bg-background text-navy',
                      )}
                    >
                      {msg.imageUrl && (
                        <button
                          type="button"
                          onClick={() =>
                            setLightboxImage({
                              src: msg.imageUrl!,
                              title: `Ảnh từ ${msg.senderName}`,
                              subtitle: formatChatTime(msg.createdAt),
                            })
                          }
                          title="Bấm để xem ảnh phóng to (Esc để thoát)"
                          className="mb-1.5 block overflow-hidden rounded-lg transition-opacity hover:opacity-95"
                        >
                          <img
                            src={msg.imageUrl}
                            alt="Ảnh đính kèm"
                            onLoad={scrollToBottom}
                            className="max-h-48 w-full rounded-lg object-cover"
                          />
                        </button>
                      )}
                      {msg.content && (
                        <p className="whitespace-pre-wrap break-words">{msg.content}</p>
                      )}
                    </div>
                  )
                })()}
                <p className="px-1 text-[10px] text-text-muted">{formatChatTime(msg.createdAt)}</p>
              </div>
            </div>
          ))
        )}
        <div />
      </div>

      {/* Composer */}
      <form onSubmit={submit} className="shrink-0 border-t border-border bg-background/60 p-2.5">
        {imageUrl && (
          <div className="mb-2 flex items-center gap-2 rounded-lg border border-border bg-surface p-1.5">
            <img src={imageUrl} alt="Ảnh sắp gửi" className="size-10 rounded object-cover" />
            <span className="flex-1 truncate text-xs text-text-muted">Đã đính kèm hình ảnh</span>
            <button
              type="button"
              aria-label="Gỡ ảnh"
              onClick={() => setImageUrl(null)}
              className="rounded-full p-1 text-text-muted hover:bg-background hover:text-navy"
            >
              <X className="size-3.5" />
            </button>
          </div>
        )}
        <div className="flex items-center gap-1.5">
          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp,image/gif"
            onChange={(e) => void handleFileChange(e)}
            className="hidden"
          />
          <button
            type="button"
            disabled={uploading || sending}
            onClick={() => fileInputRef.current?.click()}
            title="Gửi hình ảnh / GIF (hoặc dán Ctrl+V)"
            aria-label="Gửi hình ảnh"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full text-text-muted transition-colors hover:bg-surface hover:text-navy disabled:opacity-50"
          >
            {uploading ? (
              <Loader2 className="size-4 animate-spin" />
            ) : (
              <ImagePlus className="size-4" />
            )}
          </button>
          <ChatEmojiStickerPicker
            compact
            disabled={uploading}
            onSelectEmoji={(emoji) => {
              setDraft((prev) => `${prev}${emoji}`)
              requestAnimationFrame(() => inputRef.current?.focus())
            }}
            onSelectSticker={(sticker) => {
              if (sending || uploading) return
              onSend(encodeSticker(sticker.id), null, () => {})
            }}
            onSelectGif={(gifUrl) => {
              if (sending || uploading) return
              onSend('', gifUrl, () => {})
            }}
          />
          <input
            ref={inputRef}
            type="text"
            value={draft}
            onChange={(e) => setDraft(e.target.value)}
            placeholder="Nhập tin nhắn hoặc Ctrl+V dán ảnh…"
            className="h-9 min-w-0 flex-1 rounded-full border border-border bg-surface px-3.5 text-sm text-navy outline-none focus:border-primary"
          />
          <button
            type="submit"
            disabled={sending || uploading || (!draft.trim() && !imageUrl)}
            aria-label="Gửi tin nhắn"
            className="inline-flex size-9 shrink-0 items-center justify-center rounded-full bg-primary text-white transition-colors hover:bg-primary-strong disabled:cursor-not-allowed disabled:opacity-50"
          >
            {sending ? <Loader2 className="size-4 animate-spin" /> : <Send className="size-4" />}
          </button>
        </div>
      </form>
      <ImageLightbox image={lightboxImage} onClose={() => setLightboxImage(null)} />
    </div>
  )
}
