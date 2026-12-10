import { useEffect, useMemo, useRef, useState } from 'react'
import {
  ArrowLeft,
  CheckCircle2,
  Hash,
  Headset,
  ImagePlus,
  MessageSquare,
  Pin,
  PinOff,
  Plus,
  RotateCcw,
  Search,
  Send,
  Shield,
  Trash2,
  UserPlus,
  Users,
  X,
} from 'lucide-react'
import { Link, useSearchParams } from 'react-router-dom'

import { Badge } from '@/components/ui/Badge'
import { Button } from '@/components/ui/Button'
import { Card } from '@/components/ui/Card'
import { ImageLightbox, type LightboxImage } from '@/components/ui/ImageLightbox'
import { Spinner } from '@/components/ui/Spinner'
import { useToast } from '@/components/ui/toast-context'
import { useAuth } from '@/features/auth/AuthContext'
import {
  useChatMessages,
  useChatRooms,
  useCreateClubChatRoom,
  useDeleteChatMessage,
  useDeleteClubChatRoom,
  useDirectChatUsers,
  useDirectMessages,
  useDirectThreads,
  useSendChatMessage,
  useSendDirectMessage,
  useSendSupportMessage,
  useStartDirectThread,
  useSupportMessages,
  useSupportThreads,
  useTogglePinChatMessage,
  useUpdateSupportThreadStatus,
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
import { isApiMode } from '@/lib/api-client'
import { extractPastedImageFile } from '@/lib/clipboard-image'
import { cn } from '@/lib/cn'

function formatChatTime(iso: string) {
  const date = new Date(iso)
  if (Number.isNaN(date.getTime())) return ''
  const now = new Date()
  const sameDay =
    date.getDate() === now.getDate() &&
    date.getMonth() === now.getMonth() &&
    date.getFullYear() === now.getFullYear()
  if (sameDay) {
    return date.toLocaleTimeString('vi-VN', { hour: '2-digit', minute: '2-digit' })
  }
  return date.toLocaleDateString('vi-VN', { day: '2-digit', month: '2-digit' })
}

function getInitials(name: string) {
  const parts = name.trim().split(/\s+/)
  if (parts.length === 0) return '?'
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase()
  return `${parts[0][0] ?? ''}${parts[parts.length - 1][0] ?? ''}`.toUpperCase()
}

type ActiveTarget =
  | { kind: 'club'; roomId: string }
  | { kind: 'direct'; threadId: string }
  | { kind: 'support'; threadId: string }
  | null

export function ChatPage() {
  const { user } = useAuth()
  const [searchParams, setSearchParams] = useSearchParams()
  const { toast } = useToast()
  const requestedClubId = searchParams.get('club') ?? ''
  const requestedRoomId = searchParams.get('room') ?? ''
  const requestedSupport = searchParams.get('support') ?? ''
  const requestedDm = searchParams.get('dm') ?? ''

  const [search, setSearch] = useState('')
  const [selectedTarget, setSelectedTarget] = useState<ActiveTarget>(() => {
    if (requestedDm) {
      return { kind: 'direct', threadId: requestedDm }
    }
    if (requestedSupport && requestedSupport !== '1') {
      return { kind: 'support', threadId: requestedSupport }
    }
    if (requestedRoomId) {
      return { kind: 'club', roomId: requestedRoomId }
    }
    return null
  })
  const [mobileShowThread, setMobileShowThread] = useState(
    Boolean(requestedRoomId || requestedClubId || requestedSupport || requestedDm),
  )
  const [draft, setDraft] = useState('')
  const [attachedImage, setAttachedImage] = useState<string | null>(null)
  const [uploadingImage, setUploadingImage] = useState(false)
  const [lightboxImage, setLightboxImage] = useState<LightboxImage | null>(null)
  const [creatingForClub, setCreatingForClub] = useState<{ id: string; name: string } | null>(null)
  const [newRoomName, setNewRoomName] = useState('')
  const [newRoomDesc, setNewRoomDesc] = useState('')
  const [newDmOpen, setNewDmOpen] = useState(false)
  const [dmUserSearch, setDmUserSearch] = useState('')
  const [brokenAvatars, setBrokenAvatars] = useState<Record<string, boolean>>({})

  const fileInputRef = useRef<HTMLInputElement>(null)
  const messagesScrollRef = useRef<HTMLDivElement>(null)
  const composerInputRef = useRef<HTMLTextAreaElement>(null)

  const roomsQuery = useChatRooms()
  const directThreadsQuery = useDirectThreads()
  const supportThreadsQuery = useSupportThreads()
  const dmUsersQuery = useDirectChatUsers(dmUserSearch, newDmOpen)
  const startDirectMutation = useStartDirectThread()
  const rooms = useMemo(() => roomsQuery.data?.rooms ?? [], [roomsQuery.data])
  const directThreads = useMemo(
    () => directThreadsQuery.data?.threads ?? [],
    [directThreadsQuery.data],
  )
  const supportThreads = useMemo(
    () => supportThreadsQuery.data?.threads ?? [],
    [supportThreadsQuery.data],
  )
  const isAdminSupportView = supportThreadsQuery.data?.isAdminView ?? false

  const activeTarget: ActiveTarget = useMemo(() => {
    if (selectedTarget) {
      if (selectedTarget.kind === 'club' && rooms.some((r) => r.id === selectedTarget.roomId)) {
        return selectedTarget
      }
      if (selectedTarget.kind === 'direct') {
        return selectedTarget
      }
      if (
        selectedTarget.kind === 'support' &&
        (supportThreads.some((t) => t.id === selectedTarget.threadId) ||
          (user && selectedTarget.threadId === `support-${user.id}`))
      ) {
        return selectedTarget
      }
    }
    if (requestedDm) {
      return { kind: 'direct', threadId: requestedDm }
    }
    if (requestedSupport) {
      if (requestedSupport !== '1' && supportThreads.some((t) => t.id === requestedSupport)) {
        return { kind: 'support', threadId: requestedSupport }
      }
      if (supportThreads[0]) {
        return { kind: 'support', threadId: supportThreads[0].id }
      }
      if (user) {
        return { kind: 'support', threadId: `support-${user.id}` }
      }
    }
    if (requestedRoomId && rooms.some((r) => r.id === requestedRoomId)) {
      return { kind: 'club', roomId: requestedRoomId }
    }
    if (requestedClubId) {
      const clubDefault =
        rooms.find((r) => r.clubId === requestedClubId && r.isDefault) ??
        rooms.find((r) => r.clubId === requestedClubId)
      if (clubDefault) return { kind: 'club', roomId: clubDefault.id }
    }
    if (directThreads[0]) return { kind: 'direct', threadId: directThreads[0].id }
    if (rooms[0]) return { kind: 'club', roomId: rooms[0].id }
    if (supportThreads[0]) return { kind: 'support', threadId: supportThreads[0].id }
    return null
  }, [
    selectedTarget,
    requestedDm,
    requestedSupport,
    requestedRoomId,
    requestedClubId,
    directThreads,
    rooms,
    supportThreads,
    user,
  ])

  const activeRoomId = activeTarget?.kind === 'club' ? activeTarget.roomId : null
  const activeDirectThreadId = activeTarget?.kind === 'direct' ? activeTarget.threadId : null
  const activeSupportThreadId = activeTarget?.kind === 'support' ? activeTarget.threadId : null

  const messagesQuery = useChatMessages(activeRoomId)
  const directMessagesQuery = useDirectMessages(activeDirectThreadId)
  const supportMessagesQuery = useSupportMessages(activeSupportThreadId)

  const sendMessage = useSendChatMessage(activeRoomId ?? '')
  const sendDirectMsg = useSendDirectMessage(activeDirectThreadId ?? '')
  const sendSupportMsg = useSendSupportMessage(activeSupportThreadId ?? '')
  const updateSupportStatus = useUpdateSupportThreadStatus(activeSupportThreadId ?? '')
  const togglePin = useTogglePinChatMessage(activeRoomId ?? '')
  const deleteMessage = useDeleteChatMessage(activeRoomId ?? '')
  const createRoom = useCreateClubChatRoom()
  const deleteRoom = useDeleteClubChatRoom()

  const filteredSupportThreads = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('vi')
    if (!q) return supportThreads
    return supportThreads.filter((t) =>
      `${t.employeeName} ${t.employeeId} ${t.department} hỗ trợ admin`
        .toLocaleLowerCase('vi')
        .includes(q),
    )
  }, [supportThreads, search])

  const filteredDirectThreads = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('vi')
    if (!q) return directThreads
    return directThreads.filter((t) =>
      `${t.partnerName} ${t.partnerEmployeeId} ${t.partnerDepartment}`
        .toLocaleLowerCase('vi')
        .includes(q),
    )
  }, [directThreads, search])

  const groupedByClub = useMemo(() => {
    const q = search.trim().toLocaleLowerCase('vi')
    const filtered = rooms.filter(
      (r) =>
        !q ||
        `${r.clubName} ${r.name} ${r.description ?? ''}`.toLocaleLowerCase('vi').includes(q),
    )
    const map = new Map<
      string,
      {
        clubId: string
        clubName: string
        clubLogoUrl: string | null
        memberCount: number
        canManage: boolean
        rooms: ClubChatRoom[]
      }
    >()
    for (const room of filtered) {
      const existing = map.get(room.clubId)
      if (existing) {
        existing.rooms.push(room)
      } else {
        map.set(room.clubId, {
          clubId: room.clubId,
          clubName: room.clubName,
          clubLogoUrl: room.clubLogoUrl,
          memberCount: room.memberCount,
          canManage: room.canManage,
          rooms: [room],
        })
      }
    }
    return [...map.values()]
  }, [rooms, search])

  const activeClubMessages = messagesQuery.data?.messages ?? []
  const activeRoomMeta = messagesQuery.data?.room ?? null
  const activeDirectMessages = directMessagesQuery.data?.messages ?? []
  const activeDirectMeta = directMessagesQuery.data?.thread ?? null
  const activeSupportMessages = supportMessagesQuery.data?.messages ?? []
  const activeSupportMeta = supportMessagesQuery.data?.thread ?? null

  const pinnedMessages = useMemo(
    () => activeClubMessages.filter((m) => m.isPinned && !m.deletedAt),
    [activeClubMessages],
  )

  const totalUnread =
    (roomsQuery.data?.totalUnread ?? 0) +
    (directThreadsQuery.data?.totalUnread ?? 0) +
    (supportThreadsQuery.data?.totalUnread ?? 0)

  const scrollMessagesToBottom = () => {
    requestAnimationFrame(() => {
      if (messagesScrollRef.current) {
        messagesScrollRef.current.scrollTop = messagesScrollRef.current.scrollHeight
      }
    })
  }

  const lastClubMsgId = activeClubMessages[activeClubMessages.length - 1]?.id ?? ''
  const lastDirectMsgId = activeDirectMessages[activeDirectMessages.length - 1]?.id ?? ''
  const lastSupportMsgId = activeSupportMessages[activeSupportMessages.length - 1]?.id ?? ''

  useEffect(() => {
    scrollMessagesToBottom()
  }, [
    lastClubMsgId,
    lastDirectMsgId,
    lastSupportMsgId,
    activeRoomId,
    activeDirectThreadId,
    activeSupportThreadId,
  ])

  // Tự động đưa con trỏ vào ô gõ tin nhắn ngay khi mở/đổi sang phiên chat khác
  useEffect(() => {
    if (!activeTarget || newDmOpen || creatingForClub) return
    const timer = window.setTimeout(() => {
      composerInputRef.current?.focus()
    }, 30)
    return () => window.clearTimeout(timer)
  }, [activeRoomId, activeDirectThreadId, activeSupportThreadId, activeTarget, newDmOpen, creatingForClub])

  // Nếu đang ở khung chat và người dùng bắt đầu gõ phím bất kỳ → tự focus vào ô nhập
  useEffect(() => {
    if (!activeTarget || newDmOpen || creatingForClub) return
    const handleGlobalKeyDown = (event: KeyboardEvent) => {
      if (event.ctrlKey || event.metaKey || event.altKey) return
      if (event.key.length !== 1) return
      const target = event.target as HTMLElement | null
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return
      }
      composerInputRef.current?.focus()
    }
    window.addEventListener('keydown', handleGlobalKeyDown)
    return () => window.removeEventListener('keydown', handleGlobalKeyDown)
  }, [activeTarget, newDmOpen, creatingForClub])

  const handleSelectClubRoom = (room: ClubChatRoom) => {
    setSelectedTarget({ kind: 'club', roomId: room.id })
    setMobileShowThread(true)
    setSearchParams({ club: room.clubId, room: room.id }, { replace: true })
  }

  const handleSelectDirectThread = (thread: DirectThread) => {
    setSelectedTarget({ kind: 'direct', threadId: thread.id })
    setMobileShowThread(true)
    setSearchParams({ dm: thread.id }, { replace: true })
  }

  const handleStartDirectWithUser = (targetUserId: string) => {
    startDirectMutation.mutate(targetUserId, {
      onSuccess: (thread) => {
        setNewDmOpen(false)
        setDmUserSearch('')
        handleSelectDirectThread(thread)
      },
      onError: (err) =>
        toast(err instanceof Error ? err.message : 'Không thể mở cuộc trò chuyện.', {
          variant: 'error',
        }),
    })
  }

  const handleSelectSupportThread = (thread: SupportThread) => {
    setSelectedTarget({ kind: 'support', threadId: thread.id })
    setMobileShowThread(true)
    setSearchParams({ support: thread.id }, { replace: true })
  }

  const uploadImageFile = async (file: File) => {
    setUploadingImage(true)
    try {
      const url = await uploadChatImage(file)
      setAttachedImage(url)
    } catch (err) {
      toast(err instanceof Error ? err.message : 'Không thể tải ảnh lên.', { variant: 'error' })
    } finally {
      setUploadingImage(false)
    }
  }

  const handlePickImage = async (event: React.ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0]
    event.target.value = ''
    if (!file) return
    await uploadImageFile(file)
  }

  const handlePasteImage = (event: React.ClipboardEvent) => {
    const file = extractPastedImageFile(event)
    if (!file) return
    event.preventDefault()
    void uploadImageFile(file)
  }

  const handleSendSticker = (stickerId: string) => {
    const content = encodeSticker(stickerId)
    if (activeTarget?.kind === 'direct' && activeDirectThreadId) {
      sendDirectMsg.mutate({ content, imageUrl: null })
      return
    }
    if (activeTarget?.kind === 'support' && activeSupportThreadId) {
      sendSupportMsg.mutate({ content, imageUrl: null })
      return
    }
    if (activeTarget?.kind === 'club' && activeRoomId) {
      sendMessage.mutate({ content, imageUrl: null })
    }
  }

  const handleSendGif = (gifUrl: string) => {
    if (activeTarget?.kind === 'direct' && activeDirectThreadId) {
      sendDirectMsg.mutate({ content: '', imageUrl: gifUrl })
      return
    }
    if (activeTarget?.kind === 'support' && activeSupportThreadId) {
      sendSupportMsg.mutate({ content: '', imageUrl: gifUrl })
      return
    }
    if (activeTarget?.kind === 'club' && activeRoomId) {
      sendMessage.mutate({ content: '', imageUrl: gifUrl })
    }
  }

  const handleSend = () => {
    const content = draft.trim()
    if (!content && !attachedImage) return
    if (sendDirectMsg.isPending || sendSupportMsg.isPending || sendMessage.isPending || uploadingImage)
      return

    if (activeTarget?.kind === 'direct' && activeDirectThreadId) {
      sendDirectMsg.mutate(
        { content, imageUrl: attachedImage },
        {
          onSuccess: () => {
            setDraft('')
            setAttachedImage(null)
            requestAnimationFrame(() => composerInputRef.current?.focus())
          },
          onError: (err) =>
            toast(err instanceof Error ? err.message : 'Không thể gửi tin nhắn.', {
              variant: 'error',
            }),
        },
      )
      return
    }

    if (activeTarget?.kind === 'support' && activeSupportThreadId) {
      sendSupportMsg.mutate(
        { content, imageUrl: attachedImage },
        {
          onSuccess: () => {
            setDraft('')
            setAttachedImage(null)
            requestAnimationFrame(() => composerInputRef.current?.focus())
          },
          onError: (err) =>
            toast(err instanceof Error ? err.message : 'Không thể gửi tin nhắn hỗ trợ.', {
              variant: 'error',
            }),
        },
      )
      return
    }

    if (activeTarget?.kind === 'club' && activeRoomId) {
      sendMessage.mutate(
        { content, imageUrl: attachedImage },
        {
          onSuccess: () => {
            setDraft('')
            setAttachedImage(null)
            requestAnimationFrame(() => composerInputRef.current?.focus())
          },
          onError: (err) =>
            toast(err instanceof Error ? err.message : 'Không thể gửi tin nhắn.', {
              variant: 'error',
            }),
        },
      )
    }
  }

  const handleCreateRoom = (event: React.FormEvent) => {
    event.preventDefault()
    if (!creatingForClub || newRoomName.trim().length < 2) return
    createRoom.mutate(
      {
        clubId: creatingForClub.id,
        name: newRoomName.trim(),
        description: newRoomDesc.trim() || undefined,
      },
      {
        onSuccess: (created) => {
          toast(`Đã tạo nhóm chat "${created.name}".`, { variant: 'success' })
          setCreatingForClub(null)
          setNewRoomName('')
          setNewRoomDesc('')
          setSelectedTarget({ kind: 'club', roomId: created.id })
          setMobileShowThread(true)
          setSearchParams({ club: created.clubId, room: created.id }, { replace: true })
        },
        onError: (err) =>
          toast(err instanceof Error ? err.message : 'Không thể tạo nhóm chat.', {
            variant: 'error',
          }),
      },
    )
  }

  const handleDeleteRoom = () => {
    if (!activeRoomMeta || activeRoomMeta.isDefault) return
    if (!window.confirm(`Xóa nhóm chat "${activeRoomMeta.name}" và toàn bộ tin nhắn trong nhóm?`)) {
      return
    }
    deleteRoom.mutate(activeRoomMeta.id, {
      onSuccess: () => {
        toast(`Đã xóa nhóm chat "${activeRoomMeta.name}".`, { variant: 'info' })
        setSelectedTarget(null)
      },
      onError: (err) =>
        toast(err instanceof Error ? err.message : 'Không thể xóa nhóm chat.', {
          variant: 'error',
        }),
    })
  }

  const showTwoColumnWorkspace = isApiMode() || rooms.length > 0 || supportThreads.length > 0

  return (
    <div className="flex flex-col gap-4 pb-2">
      <header className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <div className="flex items-center gap-2">
            <Badge variant="primary">
              <MessageSquare aria-hidden="true" className="mr-1 size-3.5" /> MLG Chat nội bộ
            </Badge>
            {totalUnread > 0 && <Badge variant="warning">{totalUnread} tin chưa đọc</Badge>}
          </div>
          <h1 className="mt-2 font-heading text-2xl font-bold text-navy sm:text-3xl">
            Trò chuyện Câu lạc bộ & Hỗ trợ
          </h1>
          <p className="mt-1 text-sm text-text-muted">
            Nhắn tin trực tiếp với thành viên CLB hoặc gửi yêu cầu hỗ trợ trực tiếp tới Quản trị
            viên.
          </p>
        </div>
        <Link
          to="/clubs"
          className="inline-flex min-h-10 items-center gap-1.5 rounded-lg border border-border bg-surface px-4 text-sm font-semibold text-navy transition-colors hover:border-primary/40 hover:text-primary-strong"
        >
          <Users aria-hidden="true" className="size-4" />
          Danh sách CLB
        </Link>
      </header>

      {roomsQuery.isLoading && supportThreadsQuery.isLoading ? (
        <Card className="flex min-h-[420px] items-center justify-center p-8">
          <Spinner size="md" label="Đang tải danh sách trò chuyện…" />
        </Card>
      ) : !showTwoColumnWorkspace ? (
        <Card className="flex min-h-[380px] flex-col items-center justify-center p-8 text-center">
          <div className="flex size-14 items-center justify-center rounded-2xl bg-primary/10 text-primary">
            <MessageSquare aria-hidden="true" className="size-7" />
          </div>
          <h2 className="mt-4 font-heading text-xl font-bold text-navy">
            Bạn chưa có nhóm chat CLB nào
          </h2>
          <p className="mt-2 max-w-md text-sm text-text-muted">
            Mỗi Câu lạc bộ đều có nhóm chat riêng. Hãy tham gia ít nhất 1 CLB (và được Ban chủ nhiệm
            duyệt) để bắt đầu trò chuyện cùng đồng nghiệp.
          </p>
          <Link
            to="/clubs"
            className="mt-5 inline-flex min-h-11 items-center gap-2 rounded-lg bg-primary px-5 text-sm font-bold text-white transition-colors hover:bg-primary-strong"
          >
            <Users aria-hidden="true" className="size-4" />
            Khám phá & tham gia CLB
          </Link>
        </Card>
      ) : (
        <Card
          flush
          data-testid="chat-panel"
          className="grid h-[calc(100dvh-14.5rem)] min-h-[520px] grid-cols-1 overflow-hidden lg:grid-cols-[320px_minmax(0,1fr)]"
        >
          {/* Sidebar trái: Hỗ trợ trực tiếp + Nhóm chat CLB */}
          <aside
            className={cn(
              'flex min-h-0 flex-col border-r border-border bg-background/40',
              mobileShowThread ? 'hidden lg:flex' : 'flex',
            )}
          >
            <div className="border-b border-border p-3">
              <label className="relative block">
                <span className="sr-only">Tìm nhóm chat hoặc nhân viên hỗ trợ</span>
                <Search
                  aria-hidden="true"
                  className="absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted"
                />
                <input
                  type="search"
                  value={search}
                  onChange={(e) => setSearch(e.target.value)}
                  placeholder="Tìm CLB, nhóm hoặc hỗ trợ…"
                  className="h-10 w-full rounded-lg border border-border bg-surface pl-9 pr-3 text-sm outline-none focus:border-primary"
                />
              </label>
            </div>

            <div className="min-h-0 flex-1 space-y-5 overflow-y-auto p-3">
              {/* Khối Kênh Hỗ trợ trực tiếp */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between gap-2 px-1.5">
                  <div className="flex items-center gap-1.5">
                    <Headset aria-hidden="true" className="size-4 text-teal" />
                    <span className="text-xs font-bold uppercase tracking-wide text-navy">
                      {isAdminSupportView ? 'Hộp thư Hỗ trợ nhân viên' : 'Hỗ trợ trực tiếp'}
                    </span>
                  </div>
                  {(supportThreadsQuery.data?.totalUnread ?? 0) > 0 && (
                    <span className="rounded-full bg-teal px-2 py-0.5 text-[10px] font-bold text-white">
                      {supportThreadsQuery.data!.totalUnread} mới
                    </span>
                  )}
                </div>

                {filteredSupportThreads.length === 0 ? (
                  <p className="px-2 py-2 text-xs text-text-muted">
                    {isAdminSupportView
                      ? 'Chưa có nhân viên nào gửi tin nhắn hỗ trợ.'
                      : 'Kênh hỗ trợ trực tiếp sẵn sàng.'}
                  </p>
                ) : (
                  <div className="space-y-1">
                    {filteredSupportThreads.map((thread) => {
                      const isActive = activeSupportThreadId === thread.id
                      const title = isAdminSupportView
                        ? thread.employeeName
                        : 'Hỗ trợ trực tiếp (Admin)'
                      const subtitle = isAdminSupportView
                        ? `${thread.employeeId} · ${thread.department}`
                        : 'Chat trực tiếp với Quản trị viên'
                      return (
                        <button
                          key={thread.id}
                          type="button"
                          onClick={() => handleSelectSupportThread(thread)}
                          className={cn(
                            'flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2.5 text-left transition-colors',
                            isActive
                              ? 'bg-teal/15 text-navy'
                              : 'hover:bg-surface text-text',
                          )}
                        >
                          <span
                            className={cn(
                              'mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg',
                              isActive
                                ? 'bg-teal text-white'
                                : 'border border-teal/30 bg-teal/10 text-teal',
                            )}
                          >
                            <Headset aria-hidden="true" className="size-4" />
                          </span>
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-sm font-bold text-navy">{title}</span>
                              {thread.lastMessage && (
                                <span className="shrink-0 text-[11px] text-text-muted">
                                  {formatChatTime(thread.lastMessage.createdAt)}
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex items-center justify-between gap-2">
                              <p className="truncate text-xs text-text-muted">
                                {thread.lastMessage
                                  ? formatChatPreview(thread.lastMessage.content, thread.lastMessage.hasImage)
                                  : subtitle}
                              </p>
                              {thread.unreadCount > 0 && !isActive ? (
                                <span className="inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-[11px] font-bold text-white">
                                  {thread.unreadCount > 99 ? '99+' : thread.unreadCount}
                                </span>
                              ) : isAdminSupportView ? (
                                <span
                                  className={cn(
                                    'shrink-0 rounded px-1.5 py-0.5 text-[10px] font-bold',
                                    thread.status === 'RESOLVED'
                                      ? 'bg-background text-text-muted'
                                      : 'bg-teal/15 text-teal',
                                  )}
                                >
                                  {thread.status === 'RESOLVED' ? 'Đã xong' : 'Mở'}
                                </span>
                              ) : null}
                            </div>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Khối Tin nhắn riêng 1-1 giữa nhân viên */}
              <div className="space-y-1.5 border-t border-border pt-4">
                <div className="flex items-center justify-between gap-2 px-1.5">
                  <div className="flex items-center gap-1.5">
                    <MessageSquare aria-hidden="true" className="size-4 text-navy" />
                    <span className="text-xs font-bold uppercase tracking-wide text-navy">
                      Tin nhắn riêng (1-1)
                    </span>
                  </div>
                  <button
                    type="button"
                    onClick={() => setNewDmOpen(true)}
                    className="inline-flex items-center gap-1 rounded-full bg-primary/10 px-2.5 py-0.5 text-[11px] font-bold text-primary-strong transition-colors hover:bg-primary/20"
                  >
                    <UserPlus aria-hidden="true" className="size-3" />
                    Nhắn mới
                  </button>
                </div>

                {filteredDirectThreads.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => setNewDmOpen(true)}
                    className="flex w-full items-center gap-2 rounded-lg border border-dashed border-border bg-surface/60 px-2.5 py-2 text-left text-xs text-text-muted transition-colors hover:border-primary/40 hover:text-navy"
                  >
                    <UserPlus aria-hidden="true" className="size-4 shrink-0 text-primary" />
                    <span>Tìm đồng nghiệp để nhắn tin riêng 1-1</span>
                  </button>
                ) : (
                  <div className="space-y-1">
                    {filteredDirectThreads.map((thread) => {
                      const isActive = activeDirectThreadId === thread.id
                      return (
                        <button
                          key={thread.id}
                          type="button"
                          onClick={() => handleSelectDirectThread(thread)}
                          className={cn(
                            'flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2 text-left transition-colors',
                            isActive ? 'bg-primary/10 text-navy' : 'hover:bg-surface text-text',
                          )}
                        >
                          {thread.partnerAvatarUrl && !brokenAvatars[thread.partnerId] ? (
                            <img
                              src={thread.partnerAvatarUrl}
                              alt=""
                              onError={() =>
                                setBrokenAvatars((prev) => ({ ...prev, [thread.partnerId]: true }))
                              }
                              className="mt-0.5 size-8 shrink-0 rounded-full border border-border object-cover"
                            />
                          ) : (
                            <span className="mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-full bg-navy/10 text-[11px] font-bold text-navy">
                              {getInitials(thread.partnerName)}
                            </span>
                          )}
                          <div className="min-w-0 flex-1">
                            <div className="flex items-center justify-between gap-2">
                              <span className="truncate text-sm font-bold text-navy">
                                {thread.partnerName}
                              </span>
                              {thread.lastMessage && (
                                <span className="shrink-0 text-[11px] text-text-muted">
                                  {formatChatTime(thread.lastMessage.createdAt)}
                                </span>
                              )}
                            </div>
                            <div className="mt-0.5 flex items-center justify-between gap-2">
                              <p className="truncate text-xs text-text-muted">
                                {thread.lastMessage
                                  ? formatChatPreview(thread.lastMessage.content, thread.lastMessage.hasImage)
                                  : thread.partnerDepartment}
                              </p>
                              {thread.unreadCount > 0 && !isActive && (
                                <span className="inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-[11px] font-bold text-white">
                                  {thread.unreadCount > 99 ? '99+' : thread.unreadCount}
                                </span>
                              )}
                            </div>
                          </div>
                        </button>
                      )
                    })}
                  </div>
                )}
              </div>

              {/* Khối Nhóm chat CLB */}
              <div className="space-y-4 border-t border-border pt-4">
                {groupedByClub.length === 0 ? (
                  <div className="space-y-1.5 px-1.5">
                    <div className="flex items-center gap-1.5">
                      <Users aria-hidden="true" className="size-4 text-primary" />
                      <span className="text-xs font-bold uppercase tracking-wide text-navy">
                        Nhóm chat Câu lạc bộ
                      </span>
                    </div>
                    <p className="text-xs text-text-muted">
                      Chưa có nhóm chat CLB nào.{' '}
                      <Link to="/clubs" className="font-semibold text-primary-strong hover:underline">
                        Khám phá CLB
                      </Link>
                    </p>
                  </div>
                ) : (
                  groupedByClub.map((group) => (
                    <div key={group.clubId} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 px-1.5">
                        <div className="flex min-w-0 items-center gap-2">
                          {group.clubLogoUrl ? (
                            <img
                              src={group.clubLogoUrl}
                              alt=""
                              className="size-6 shrink-0 rounded-md border border-border bg-white object-cover"
                            />
                          ) : (
                            <span className="flex size-6 shrink-0 items-center justify-center rounded-md bg-navy/10 text-[10px] font-bold text-navy">
                              {getInitials(group.clubName)}
                            </span>
                          )}
                          <span className="truncate text-xs font-bold uppercase tracking-wide text-navy">
                            {group.clubName}
                          </span>
                        </div>
                        {group.canManage && (
                          <button
                            type="button"
                            onClick={() =>
                              setCreatingForClub({ id: group.clubId, name: group.clubName })
                            }
                            title="Tạo thêm nhóm chat trong CLB này"
                            className="inline-flex size-6 shrink-0 items-center justify-center rounded-md text-text-muted transition-colors hover:bg-primary/10 hover:text-primary-strong"
                          >
                            <Plus aria-hidden="true" className="size-4" />
                          </button>
                        )}
                      </div>

                      <div className="space-y-1">
                        {group.rooms.map((room) => {
                          const isActive = activeRoomId === room.id
                          return (
                            <button
                              key={room.id}
                              type="button"
                              onClick={() => handleSelectClubRoom(room)}
                              className={cn(
                                'flex w-full items-start gap-2.5 rounded-lg px-2.5 py-2.5 text-left transition-colors',
                                isActive
                                  ? 'bg-primary/10 text-primary-strong'
                                  : 'hover:bg-surface text-text',
                              )}
                            >
                              <span
                                className={cn(
                                  'mt-0.5 flex size-8 shrink-0 items-center justify-center rounded-lg',
                                  isActive
                                    ? 'bg-primary text-white'
                                    : 'bg-surface border border-border text-text-muted',
                                )}
                              >
                                <Hash aria-hidden="true" className="size-4" />
                              </span>
                              <div className="min-w-0 flex-1">
                                <div className="flex items-center justify-between gap-2">
                                  <span
                                    className={cn(
                                      'truncate text-sm',
                                      isActive || room.unreadCount > 0
                                        ? 'font-bold text-navy'
                                        : 'font-semibold text-text',
                                    )}
                                  >
                                    {room.name}
                                  </span>
                                  {room.lastMessage && (
                                    <span className="shrink-0 text-[11px] text-text-muted">
                                      {formatChatTime(room.lastMessage.createdAt)}
                                    </span>
                                  )}
                                </div>
                                <div className="mt-0.5 flex items-center justify-between gap-2">
                                  <p className="truncate text-xs text-text-muted">
                                    {room.lastMessage
                                      ? `${room.lastMessage.senderName}: ${formatChatPreview(room.lastMessage.content, room.lastMessage.hasImage)}`
                                      : 'Chưa có tin nhắn nào'}
                                  </p>
                                  {room.unreadCount > 0 && !isActive && (
                                    <span className="inline-flex min-w-5 shrink-0 items-center justify-center rounded-full bg-primary px-1.5 py-0.5 text-[11px] font-bold text-white">
                                      {room.unreadCount > 99 ? '99+' : room.unreadCount}
                                    </span>
                                  )}
                                </div>
                              </div>
                            </button>
                          )
                        })}
                      </div>
                    </div>
                  ))
                )}
              </div>
            </div>
          </aside>

          {/* Khung hội thoại bên phải */}
          <section
            onPaste={handlePasteImage}
            className={cn(
              'flex min-h-0 flex-col bg-surface',
              mobileShowThread ? 'flex' : 'hidden lg:flex',
            )}
          >
            {!activeTarget ? (
              <div className="flex flex-1 flex-col items-center justify-center p-8 text-center">
                <div className="flex size-12 items-center justify-center rounded-2xl bg-teal/10 text-teal">
                  <Headset aria-hidden="true" className="size-6" />
                </div>
                <p className="mt-3 font-heading text-base font-bold text-navy">
                  {isAdminSupportView
                    ? 'Hộp thư Hỗ trợ nhân viên đang sẵn sàng'
                    : 'Chọn một cuộc trò chuyện để bắt đầu'}
                </p>
                <p className="mt-1 max-w-sm text-xs text-text-muted">
                  {isAdminSupportView
                    ? 'Khi có nhân viên nhắn yêu cầu hỗ trợ hoặc khi có Câu lạc bộ mới, cuộc trò chuyện sẽ xuất hiện ngay ở cột bên trái.'
                    : 'Chọn Hộp thư Hỗ trợ trực tiếp hoặc một nhóm chat CLB ở cột bên trái.'}
                </p>
              </div>
            ) : activeTarget.kind === 'direct' ? (
              /* ===== KHUNG CHAT RIÊNG 1-1 GIỮA NHÂN VIÊN ===== */
              <>
                <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setMobileShowThread(false)}
                      aria-label="Quay lại danh sách"
                      className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border text-navy lg:hidden"
                    >
                      <ArrowLeft aria-hidden="true" className="size-4" />
                    </button>
                    {activeDirectMeta?.partnerAvatarUrl &&
                    !brokenAvatars[activeDirectMeta.partnerId] ? (
                      <img
                        src={activeDirectMeta.partnerAvatarUrl}
                        alt=""
                        onError={() =>
                          setBrokenAvatars((prev) => ({
                            ...prev,
                            [activeDirectMeta.partnerId]: true,
                          }))
                        }
                        className="size-10 shrink-0 rounded-full border border-border object-cover"
                      />
                    ) : (
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-navy/10 text-sm font-bold text-navy">
                        {getInitials(activeDirectMeta?.partnerName ?? 'NV')}
                      </span>
                    )}
                    <div className="min-w-0">
                      <h2 className="truncate font-heading text-base font-bold text-navy">
                        {activeDirectMeta?.partnerName ?? 'Tin nhắn riêng'}
                      </h2>
                      <p className="truncate text-xs text-text-muted">
                        {activeDirectMeta
                          ? `${activeDirectMeta.partnerEmployeeId} · ${activeDirectMeta.partnerDepartment} · ${activeDirectMeta.partnerCompany}`
                          : 'Trò chuyện riêng 1-1 giữa nhân viên Mỹ Lan'}
                      </p>
                    </div>
                  </div>
                </div>

                <div
                  ref={messagesScrollRef}
                  className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-background/30 p-4"
                >
                  {directMessagesQuery.isLoading ? (
                    <div className="flex h-full items-center justify-center">
                      <Spinner size="md" label="Đang tải tin nhắn…" />
                    </div>
                  ) : activeDirectMessages.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center text-center text-sm text-text-muted">
                      <MessageSquare aria-hidden="true" className="size-9 text-primary/50" />
                      <p className="mt-2 font-semibold text-navy">
                        Bắt đầu trò chuyện với {activeDirectMeta?.partnerName ?? 'đồng nghiệp'}
                      </p>
                      <p className="mt-1 max-w-sm text-xs">
                        Gửi tin nhắn hoặc nhấn Ctrl+V để dán nhanh ảnh chụp màn hình vào khung chat.
                      </p>
                    </div>
                  ) : (
                    activeDirectMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className={cn(
                          'flex items-end gap-2.5',
                          msg.isMine ? 'flex-row-reverse' : 'flex-row',
                        )}
                      >
                        {!msg.isMine &&
                          (msg.senderAvatarUrl && !brokenAvatars[msg.senderUserId] ? (
                            <img
                              src={msg.senderAvatarUrl}
                              alt=""
                              onError={() =>
                                setBrokenAvatars((prev) => ({ ...prev, [msg.senderUserId]: true }))
                              }
                              className="size-8 shrink-0 rounded-full border border-border object-cover"
                            />
                          ) : (
                            <span className="flex size-8 shrink-0 items-center justify-center rounded-full bg-navy/10 text-[11px] font-bold text-navy">
                              {getInitials(msg.senderName)}
                            </span>
                          ))}
                        <div
                          className={cn(
                            'flex max-w-[75%] flex-col gap-1',
                            msg.isMine ? 'items-end' : 'items-start',
                          )}
                        >
                          {(() => {
                            const sticker = !msg.imageUrl ? parseStickerMessage(msg.content) : null
                            if (sticker) return <StickerBubble sticker={sticker} />
                            return (
                              <div
                                className={cn(
                                  'rounded-2xl px-3.5 py-2.5 text-sm shadow-sm',
                                  msg.isMine
                                    ? 'rounded-tr-sm bg-primary text-white'
                                    : 'rounded-tl-sm border border-border bg-surface text-text',
                                )}
                              >
                                {msg.imageUrl && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setLightboxImage({
                                        src: msg.imageUrl!,
                                        title: `Ảnh từ ${msg.senderName}`,
                                        subtitle: activeDirectMeta?.partnerName,
                                      })
                                    }
                                    className="mb-2 block overflow-hidden rounded-lg"
                                  >
                                    <img
                                      src={msg.imageUrl}
                                      alt="Ảnh đính kèm trong chat"
                                      className="max-h-60 max-w-full rounded-lg object-cover"
                                      onLoad={scrollMessagesToBottom}
                                    />
                                  </button>
                                )}
                                {msg.content && (
                                  <p className="whitespace-pre-wrap break-words leading-relaxed">
                                    {msg.content}
                                  </p>
                                )}
                              </div>
                            )
                          })()}
                          <span className="px-1 text-[10px] text-text-muted">
                            {formatChatTime(msg.createdAt)}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                  <div />
                </div>

                {/* Thanh soạn tin riêng 1-1 */}
                <div className="shrink-0 border-t border-border bg-surface p-3">
                  {attachedImage && (
                    <div className="mb-2 inline-flex items-center gap-2 rounded-lg border border-border bg-background p-1.5">
                      <img
                        src={attachedImage}
                        alt="Ảnh chờ gửi"
                        className="size-14 rounded-md object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setAttachedImage(null)}
                        aria-label="Gỡ ảnh đính kèm"
                        className="inline-flex size-7 items-center justify-center rounded-full bg-surface text-text-muted hover:text-error"
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                  )}
                  <div className="flex items-end gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={(e) => void handlePickImage(e)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => fileInputRef.current?.click()}
                      title="Đính kèm hình ảnh (hoặc dán Ctrl+V)"
                      aria-label="Đính kèm hình ảnh"
                      className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-navy transition-colors hover:border-primary/40 hover:text-primary-strong disabled:opacity-50"
                    >
                      <ImagePlus aria-hidden="true" className="size-5" />
                    </button>
                    <ChatEmojiStickerPicker
                      disabled={uploadingImage}
                      onSelectEmoji={(emoji) => {
                        setDraft((prev) => `${prev}${emoji}`)
                        requestAnimationFrame(() => composerInputRef.current?.focus())
                      }}
                      onSelectSticker={(sticker) => handleSendSticker(sticker.id)}
                      onSelectGif={handleSendGif}
                    />
                    <textarea
                      ref={composerInputRef}
                      rows={1}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault()
                          handleSend()
                        }
                      }}
                      placeholder={`Nhắn tin tới ${activeDirectMeta?.partnerName ?? 'đồng nghiệp'}… (Enter gửi · Ctrl+V dán ảnh)`}
                      className="max-h-32 min-h-11 flex-1 resize-none rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm outline-none focus:border-primary"
                    />
                    <Button
                      loading={sendDirectMsg.isPending || uploadingImage}
                      disabled={!draft.trim() && !attachedImage}
                      onClick={handleSend}
                      className="h-11 shrink-0 px-4"
                    >
                      <Send aria-hidden="true" className="size-4" />
                      <span className="hidden sm:inline">Gửi</span>
                    </Button>
                  </div>
                </div>
              </>
            ) : activeTarget.kind === 'support' ? (
              /* ===== KHUNG CHAT HỖ TRỢ TRỰC TIẾP ===== */
              <>
                <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setMobileShowThread(false)}
                      aria-label="Quay lại danh sách"
                      className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border text-navy lg:hidden"
                    >
                      <ArrowLeft aria-hidden="true" className="size-4" />
                    </button>
                    <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-teal/15 text-teal">
                      <Headset aria-hidden="true" className="size-5" />
                    </span>
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate font-heading text-base font-bold text-navy">
                          {activeSupportMeta?.canManage
                            ? `Hỗ trợ: ${activeSupportMeta.employeeName}`
                            : 'Hỗ trợ trực tiếp · Quản trị viên'}
                        </h2>
                        {activeSupportMeta && (
                          <Badge
                            variant={activeSupportMeta.status === 'RESOLVED' ? 'neutral' : 'success'}
                          >
                            {activeSupportMeta.status === 'RESOLVED' ? 'Đã xử lý' : 'Đang mở'}
                          </Badge>
                        )}
                      </div>
                      <p className="truncate text-xs text-text-muted">
                        {activeSupportMeta?.canManage
                          ? `${activeSupportMeta.employeeId} · ${activeSupportMeta.department} · ${activeSupportMeta.company}`
                          : 'Nhắn trực tiếp yêu cầu cần hỗ trợ — Quản trị viên sẽ tiếp nhận và phản hồi tại đây.'}
                      </p>
                    </div>
                  </div>
                  {activeSupportMeta?.canManage && (
                    <Button
                      size="sm"
                      variant={activeSupportMeta.status === 'RESOLVED' ? 'secondary' : 'primary'}
                      loading={updateSupportStatus.isPending}
                      onClick={() =>
                        updateSupportStatus.mutate(
                          activeSupportMeta.status === 'RESOLVED' ? 'OPEN' : 'RESOLVED',
                          {
                            onSuccess: () =>
                              toast(
                                activeSupportMeta.status === 'RESOLVED'
                                  ? 'Đã mở lại yêu cầu hỗ trợ.'
                                  : 'Đã đánh dấu xử lý xong.',
                                { variant: 'success' },
                              ),
                          },
                        )
                      }
                    >
                      {activeSupportMeta.status === 'RESOLVED' ? (
                        <>
                          <RotateCcw aria-hidden="true" className="size-4" /> Mở lại
                        </>
                      ) : (
                        <>
                          <CheckCircle2 aria-hidden="true" className="size-4" /> Đánh dấu đã xong
                        </>
                      )}
                    </Button>
                  )}
                </div>

                <div
                  ref={messagesScrollRef}
                  className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-background/30 p-4"
                >
                  {supportMessagesQuery.isLoading ? (
                    <div className="flex h-full items-center justify-center">
                      <Spinner size="md" label="Đang tải hội thoại hỗ trợ…" />
                    </div>
                  ) : activeSupportMessages.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center text-center text-sm text-text-muted">
                      <Headset aria-hidden="true" className="size-9 text-teal/60" />
                      <p className="mt-2 font-semibold text-navy">Kênh hỗ trợ trực tiếp</p>
                      <p className="mt-1 max-w-sm text-xs">
                        Cần hỗ trợ tài khoản, sự kiện, câu lạc bộ hay báo lỗi hệ thống? Hãy nhắn tin
                        hoặc gửi ảnh chụp màn hình ngay bên dưới để Quản trị viên xử lý trực tiếp.
                      </p>
                    </div>
                  ) : (
                    activeSupportMessages.map((msg) => (
                      <div
                        key={msg.id}
                        className={cn(
                          'flex gap-2.5',
                          msg.isMine ? 'flex-row-reverse' : 'flex-row',
                        )}
                      >
                        {!msg.isMine && (
                          <div className="mt-0.5 shrink-0">
                            {msg.senderAvatarUrl && !brokenAvatars[msg.senderAvatarUrl] ? (
                              <img
                                src={msg.senderAvatarUrl}
                                alt={msg.senderName}
                                onError={() =>
                                  setBrokenAvatars((prev) => ({
                                    ...prev,
                                    [msg.senderAvatarUrl!]: true,
                                  }))
                                }
                                className="size-8 rounded-full border border-border object-cover"
                              />
                            ) : (
                              <span className="flex size-8 items-center justify-center rounded-full bg-teal/15 text-xs font-bold text-teal">
                                {getInitials(msg.senderName)}
                              </span>
                            )}
                          </div>
                        )}
                        <div
                          className={cn(
                            'flex max-w-[80%] flex-col gap-1 sm:max-w-[70%]',
                            msg.isMine ? 'items-end' : 'items-start',
                          )}
                        >
                          {!msg.isMine && (
                            <div className="flex flex-wrap items-center gap-1.5 px-1">
                              <span className="text-xs font-bold text-navy">{msg.senderName}</span>
                              {msg.senderIsAdmin && (
                                <span className="inline-flex items-center gap-0.5 rounded bg-teal/15 px-1.5 py-0.5 text-[10px] font-bold text-teal">
                                  <Shield aria-hidden="true" className="size-2.5" /> Quản trị viên
                                </span>
                              )}
                              <span className="text-[11px] text-text-muted">
                                {msg.senderDepartment}
                              </span>
                            </div>
                          )}
                          {(() => {
                            const sticker = !msg.imageUrl ? parseStickerMessage(msg.content) : null
                            if (sticker) return <StickerBubble sticker={sticker} />
                            return (
                              <div
                                className={cn(
                                  'rounded-2xl px-3.5 py-2.5 text-sm shadow-sm',
                                  msg.isMine
                                    ? 'rounded-tr-sm bg-teal text-white'
                                    : 'rounded-tl-sm border border-border bg-surface text-text',
                                )}
                              >
                                {msg.imageUrl && (
                                  <button
                                    type="button"
                                    onClick={() =>
                                      setLightboxImage({
                                        src: msg.imageUrl!,
                                        title: `Ảnh từ ${msg.senderName}`,
                                        subtitle: 'Hỗ trợ trực tiếp',
                                      })
                                    }
                                    className="mb-2 block overflow-hidden rounded-lg"
                                  >
                                    <img
                                      src={msg.imageUrl}
                                      alt="Ảnh đính kèm hỗ trợ"
                                      className="max-h-60 max-w-full rounded-lg object-cover"
                                      onLoad={scrollMessagesToBottom}
                                    />
                                  </button>
                                )}
                                {msg.content && (
                                  <p className="whitespace-pre-wrap break-words leading-relaxed">
                                    {msg.content}
                                  </p>
                                )}
                              </div>
                            )
                          })()}
                          <span className="px-1 text-[10px] text-text-muted">
                            {formatChatTime(msg.createdAt)}
                          </span>
                        </div>
                      </div>
                    ))
                  )}
                  <div />
                </div>

                {/* Thanh soạn tin hỗ trợ */}
                <div className="shrink-0 border-t border-border bg-surface p-3">
                  {attachedImage && (
                    <div className="mb-2 inline-flex items-center gap-2 rounded-lg border border-border bg-background p-1.5">
                      <img
                        src={attachedImage}
                        alt="Ảnh chờ gửi"
                        className="size-14 rounded-md object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setAttachedImage(null)}
                        aria-label="Gỡ ảnh đính kèm"
                        className="inline-flex size-7 items-center justify-center rounded-full bg-surface text-text-muted hover:text-error"
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                  )}
                  <div className="flex items-end gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={(e) => void handlePickImage(e)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => fileInputRef.current?.click()}
                      title="Gửi ảnh chụp màn hình"
                      aria-label="Đính kèm hình ảnh"
                      className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-navy transition-colors hover:border-teal hover:text-teal disabled:opacity-50"
                    >
                      <ImagePlus aria-hidden="true" className="size-5" />
                    </button>
                    <ChatEmojiStickerPicker
                      disabled={uploadingImage}
                      onSelectEmoji={(emoji) => {
                        setDraft((prev) => `${prev}${emoji}`)
                        requestAnimationFrame(() => composerInputRef.current?.focus())
                      }}
                      onSelectSticker={(sticker) => handleSendSticker(sticker.id)}
                      onSelectGif={handleSendGif}
                    />
                    <textarea
                      ref={composerInputRef}
                      rows={1}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault()
                          handleSend()
                        }
                      }}
                      placeholder={
                        activeSupportMeta?.canManage
                          ? `Phản hồi cho ${activeSupportMeta.employeeName}… (Enter gửi · Ctrl+V dán ảnh)`
                          : 'Nhập nội dung cần Quản trị viên hỗ trợ… (Enter gửi · Ctrl+V dán ảnh)'
                      }
                      className="max-h-32 min-h-11 flex-1 resize-none rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm outline-none focus:border-teal"
                    />
                    <Button
                      loading={sendSupportMsg.isPending || uploadingImage}
                      disabled={!draft.trim() && !attachedImage}
                      onClick={handleSend}
                      className="h-11 shrink-0 px-4"
                    >
                      <Send aria-hidden="true" className="size-4" />
                      <span className="hidden sm:inline">Gửi</span>
                    </Button>
                  </div>
                </div>
              </>
            ) : (
              /* ===== KHUNG CHAT NHÓM CLB ===== */
              <>
                <div className="flex shrink-0 items-center justify-between gap-3 border-b border-border px-4 py-3">
                  <div className="flex min-w-0 items-center gap-2.5">
                    <button
                      type="button"
                      onClick={() => setMobileShowThread(false)}
                      aria-label="Quay lại danh sách nhóm"
                      className="inline-flex size-9 shrink-0 items-center justify-center rounded-lg border border-border text-navy lg:hidden"
                    >
                      <ArrowLeft aria-hidden="true" className="size-4" />
                    </button>
                    {activeRoomMeta?.clubLogoUrl ? (
                      <img
                        src={activeRoomMeta.clubLogoUrl}
                        alt=""
                        className="size-10 shrink-0 rounded-xl border border-border bg-white object-cover"
                      />
                    ) : (
                      <span className="flex size-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                        <Hash aria-hidden="true" className="size-5" />
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <h2 className="truncate font-heading text-base font-bold text-navy">
                          {activeRoomMeta?.name ?? 'Đang tải…'}
                        </h2>
                        {activeRoomMeta && (
                          <Link
                            to={`/clubs/${activeRoomMeta.clubId}`}
                            className="truncate text-xs font-semibold text-primary-strong hover:underline"
                          >
                            {activeRoomMeta.clubName}
                          </Link>
                        )}
                      </div>
                      <p className="truncate text-xs text-text-muted">
                        {activeRoomMeta
                          ? `${activeRoomMeta.memberCount} thành viên${activeRoomMeta.description ? ` · ${activeRoomMeta.description}` : ''}`
                          : 'Đang kết nối nhóm chat…'}
                      </p>
                    </div>
                  </div>
                  <div className="flex shrink-0 items-center gap-2">
                    {activeRoomMeta?.canManage && !activeRoomMeta.isDefault && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={handleDeleteRoom}
                        title="Xóa nhóm chat phụ này"
                      >
                        <Trash2 aria-hidden="true" className="size-4 text-error" />
                        <span className="hidden sm:inline">Xóa nhóm</span>
                      </Button>
                    )}
                  </div>
                </div>

                {pinnedMessages.length > 0 && (
                  <div className="flex shrink-0 items-center justify-between gap-2 border-b border-gold/40 bg-gold/10 px-4 py-2 text-xs">
                    <div className="flex min-w-0 items-center gap-2">
                      <Pin aria-hidden="true" className="size-3.5 shrink-0 text-warning" />
                      <span className="truncate font-semibold text-navy">
                        Ghim ({pinnedMessages.length}):
                      </span>
                      <span className="truncate text-text">
                        {pinnedMessages[pinnedMessages.length - 1].senderName}:{' '}
                        {pinnedMessages[pinnedMessages.length - 1].content || '[Hình ảnh]'}
                      </span>
                    </div>
                    {activeRoomMeta?.canManage && (
                      <button
                        type="button"
                        onClick={() =>
                          togglePin.mutate(pinnedMessages[pinnedMessages.length - 1].id)
                        }
                        className="shrink-0 font-semibold text-text-muted hover:text-navy"
                      >
                        Bỏ ghim
                      </button>
                    )}
                  </div>
                )}

                <div
                  ref={messagesScrollRef}
                  className="min-h-0 flex-1 space-y-3 overflow-y-auto bg-background/30 p-4"
                >
                  {messagesQuery.isLoading ? (
                    <div className="flex h-full items-center justify-center">
                      <Spinner size="md" label="Đang tải tin nhắn…" />
                    </div>
                  ) : activeClubMessages.length === 0 ? (
                    <div className="flex h-full flex-col items-center justify-center text-center text-sm text-text-muted">
                      <MessageSquare aria-hidden="true" className="size-8 text-border" />
                      <p className="mt-2 font-semibold text-navy">Chưa có tin nhắn nào</p>
                      <p className="mt-1 max-w-xs text-xs">
                        Hãy gửi lời chào đầu tiên tới mọi người trong nhóm{' '}
                        <strong>{activeRoomMeta?.name}</strong>!
                      </p>
                    </div>
                  ) : (
                    activeClubMessages.map((msg) => {
                      const canRecall = msg.isMine || Boolean(activeRoomMeta?.canManage)
                      return (
                        <div
                          key={msg.id}
                          className={cn(
                            'group flex gap-2.5',
                            msg.isMine ? 'flex-row-reverse' : 'flex-row',
                          )}
                        >
                          {!msg.isMine && (
                            <div className="mt-0.5 shrink-0">
                              {msg.senderAvatarUrl && !brokenAvatars[msg.senderAvatarUrl] ? (
                                <img
                                  src={msg.senderAvatarUrl}
                                  alt={msg.senderName}
                                  onError={() =>
                                    setBrokenAvatars((prev) => ({
                                      ...prev,
                                      [msg.senderAvatarUrl!]: true,
                                    }))
                                  }
                                  className="size-8 rounded-full border border-border object-cover"
                                />
                              ) : (
                                <span className="flex size-8 items-center justify-center rounded-full bg-navy/10 text-xs font-bold text-navy">
                                  {getInitials(msg.senderName)}
                                </span>
                              )}
                            </div>
                          )}

                          <div
                            className={cn(
                              'flex max-w-[80%] flex-col gap-1 sm:max-w-[70%]',
                              msg.isMine ? 'items-end' : 'items-start',
                            )}
                          >
                            {!msg.isMine && (
                              <div className="flex flex-wrap items-center gap-1.5 px-1">
                                <button
                                  type="button"
                                  onClick={() => handleStartDirectWithUser(msg.senderUserId)}
                                  title={`Nhắn tin riêng cho ${msg.senderName}`}
                                  className="text-xs font-bold text-navy hover:text-primary-strong hover:underline"
                                >
                                  {msg.senderName}
                                </button>
                                {msg.senderClubRole === 'LEADER' && (
                                  <span className="inline-flex items-center gap-0.5 rounded bg-primary/10 px-1.5 py-0.5 text-[10px] font-bold text-primary-strong">
                                    <Shield aria-hidden="true" className="size-2.5" /> Trưởng CLB
                                  </span>
                                )}
                                {msg.senderClubRole === 'DEPUTY' && (
                                  <span className="inline-flex items-center gap-0.5 rounded bg-navy/10 px-1.5 py-0.5 text-[10px] font-bold text-navy">
                                    <Shield aria-hidden="true" className="size-2.5" /> Phó CLB
                                  </span>
                                )}
                                <span className="text-[11px] text-text-muted">
                                  {msg.senderDepartment}
                                </span>
                              </div>
                            )}

                            <div className="flex items-center gap-1.5">
                              {msg.isMine && !msg.deletedAt && (
                                <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                                  {activeRoomMeta?.canManage && (
                                    <button
                                      type="button"
                                      onClick={() => togglePin.mutate(msg.id)}
                                      title={msg.isPinned ? 'Bỏ ghim tin nhắn' : 'Ghim tin nhắn'}
                                      className="rounded p-1 text-text-muted hover:bg-surface hover:text-navy"
                                    >
                                      {msg.isPinned ? (
                                        <PinOff className="size-3.5" />
                                      ) : (
                                        <Pin className="size-3.5" />
                                      )}
                                    </button>
                                  )}
                                  {canRecall && (
                                    <button
                                      type="button"
                                      onClick={() => deleteMessage.mutate(msg.id)}
                                      title="Thu hồi tin nhắn"
                                      className="rounded p-1 text-text-muted hover:bg-surface hover:text-error"
                                    >
                                      <Trash2 className="size-3.5" />
                                    </button>
                                  )}
                                </div>
                              )}

                              {(() => {
                                const sticker =
                                  !msg.deletedAt && !msg.imageUrl
                                    ? parseStickerMessage(msg.content)
                                    : null
                                if (sticker) return <StickerBubble sticker={sticker} />
                                return (
                                  <div
                                    className={cn(
                                      'rounded-2xl px-3.5 py-2.5 text-sm shadow-sm',
                                      msg.deletedAt
                                        ? 'border border-dashed border-border bg-surface/60 italic text-text-muted'
                                        : msg.isMine
                                          ? 'rounded-tr-sm bg-primary text-white'
                                          : 'rounded-tl-sm border border-border bg-surface text-text',
                                    )}
                                  >
                                    {msg.deletedAt ? (
                                      <span>Tin nhắn đã được thu hồi</span>
                                    ) : (
                                      <>
                                        {msg.imageUrl && (
                                          <button
                                            type="button"
                                            onClick={() =>
                                              setLightboxImage({
                                                src: msg.imageUrl!,
                                                title: `Ảnh từ ${msg.senderName}`,
                                                subtitle: activeRoomMeta?.name,
                                              })
                                            }
                                            className="mb-2 block overflow-hidden rounded-lg"
                                          >
                                            <img
                                              src={msg.imageUrl}
                                              alt="Ảnh đính kèm trong chat"
                                              className="max-h-60 max-w-full rounded-lg object-cover"
                                      onLoad={scrollMessagesToBottom}
                                            />
                                          </button>
                                        )}
                                        {msg.content && (
                                          <p className="whitespace-pre-wrap break-words leading-relaxed">
                                            {msg.content}
                                          </p>
                                        )}
                                      </>
                                    )}
                                  </div>
                                )
                              })()}

                              {!msg.isMine && !msg.deletedAt && (
                                <div className="flex items-center gap-1 opacity-0 transition-opacity group-hover:opacity-100">
                                  {activeRoomMeta?.canManage && (
                                    <button
                                      type="button"
                                      onClick={() => togglePin.mutate(msg.id)}
                                      title={msg.isPinned ? 'Bỏ ghim tin nhắn' : 'Ghim tin nhắn'}
                                      className="rounded p-1 text-text-muted hover:bg-surface hover:text-navy"
                                    >
                                      {msg.isPinned ? (
                                        <PinOff className="size-3.5" />
                                      ) : (
                                        <Pin className="size-3.5" />
                                      )}
                                    </button>
                                  )}
                                  {canRecall && (
                                    <button
                                      type="button"
                                      onClick={() => deleteMessage.mutate(msg.id)}
                                      title="Gỡ tin nhắn"
                                      className="rounded p-1 text-text-muted hover:bg-surface hover:text-error"
                                    >
                                      <Trash2 className="size-3.5" />
                                    </button>
                                  )}
                                </div>
                              )}
                            </div>

                            <span className="px-1 text-[10px] text-text-muted">
                              {formatChatTime(msg.createdAt)}
                              {msg.isPinned && ' · Đã ghim'}
                            </span>
                          </div>
                        </div>
                      )
                    })
                  )}
                  <div />
                </div>

                <div className="shrink-0 border-t border-border bg-surface p-3">
                  {attachedImage && (
                    <div className="mb-2 inline-flex items-center gap-2 rounded-lg border border-border bg-background p-1.5">
                      <img
                        src={attachedImage}
                        alt="Ảnh chờ gửi"
                        className="size-14 rounded-md object-cover"
                      />
                      <button
                        type="button"
                        onClick={() => setAttachedImage(null)}
                        aria-label="Gỡ ảnh đính kèm"
                        className="inline-flex size-7 items-center justify-center rounded-full bg-surface text-text-muted hover:text-error"
                      >
                        <X className="size-4" />
                      </button>
                    </div>
                  )}

                  <div className="flex items-end gap-2">
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif"
                      onChange={(e) => void handlePickImage(e)}
                      className="hidden"
                    />
                    <button
                      type="button"
                      disabled={uploadingImage}
                      onClick={() => fileInputRef.current?.click()}
                      title="Đính kèm hình ảnh"
                      aria-label="Đính kèm hình ảnh"
                      className="inline-flex size-11 shrink-0 items-center justify-center rounded-lg border border-border bg-background text-navy transition-colors hover:border-primary/40 hover:text-primary-strong disabled:opacity-50"
                    >
                      <ImagePlus aria-hidden="true" className="size-5" />
                    </button>
                    <ChatEmojiStickerPicker
                      disabled={uploadingImage}
                      onSelectEmoji={(emoji) => {
                        setDraft((prev) => `${prev}${emoji}`)
                        requestAnimationFrame(() => composerInputRef.current?.focus())
                      }}
                      onSelectSticker={(sticker) => handleSendSticker(sticker.id)}
                      onSelectGif={handleSendGif}
                    />

                    <textarea
                      ref={composerInputRef}
                      rows={1}
                      value={draft}
                      onChange={(e) => setDraft(e.target.value)}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' && !e.shiftKey) {
                          e.preventDefault()
                          handleSend()
                        }
                      }}
                      placeholder={`Nhắn tin tới ${activeRoomMeta?.name ?? 'nhóm'}… (Enter gửi · Ctrl+V dán ảnh)`}
                      className="max-h-32 min-h-11 flex-1 resize-none rounded-lg border border-border bg-background px-3.5 py-2.5 text-sm outline-none focus:border-primary"
                    />

                    <Button
                      loading={sendMessage.isPending || uploadingImage}
                      disabled={!draft.trim() && !attachedImage}
                      onClick={handleSend}
                      className="h-11 shrink-0 px-4"
                    >
                      <Send aria-hidden="true" className="size-4" />
                      <span className="hidden sm:inline">Gửi</span>
                    </Button>
                  </div>
                </div>
              </>
            )}
          </section>
        </Card>
      )}

      {newDmOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="new-dm-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-overlay/50 p-4 backdrop-blur-[1px]"
        >
          <Card className="w-full max-w-md p-5 shadow-overlay">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 id="new-dm-title" className="font-heading text-lg font-bold text-navy">
                  Nhắn tin riêng với đồng nghiệp
                </h2>
                <p className="text-xs text-text-muted">
                  Tìm theo họ tên, mã nhân viên hoặc phòng ban
                </p>
              </div>
              <button
                type="button"
                onClick={() => {
                  setNewDmOpen(false)
                  setDmUserSearch('')
                }}
                aria-label="Đóng"
                className="rounded-lg p-1 text-text-muted hover:bg-background hover:text-navy"
              >
                <X className="size-5" />
              </button>
            </div>
            <div className="relative mt-4">
              <Search
                aria-hidden="true"
                className="pointer-events-none absolute left-3 top-1/2 size-4 -translate-y-1/2 text-text-muted"
              />
              <input
                type="text"
                autoFocus
                value={dmUserSearch}
                onChange={(e) => setDmUserSearch(e.target.value)}
                placeholder="Nhập tên, mã NV hoặc phòng ban…"
                className="h-10 w-full rounded-lg border border-border bg-background pl-9 pr-3 text-sm outline-none focus:border-primary"
              />
            </div>
            <div className="mt-3 max-h-72 space-y-1 overflow-y-auto">
              {dmUsersQuery.isLoading ? (
                <div className="flex items-center justify-center py-8">
                  <Spinner size="sm" label="Đang tìm đồng nghiệp…" />
                </div>
              ) : (dmUsersQuery.data ?? []).length === 0 ? (
                <p className="py-8 text-center text-xs text-text-muted">
                  Không tìm thấy nhân viên phù hợp.
                </p>
              ) : (
                (dmUsersQuery.data ?? []).map((colleague) => (
                  <button
                    key={colleague.id}
                    type="button"
                    disabled={startDirectMutation.isPending}
                    onClick={() => handleStartDirectWithUser(colleague.id)}
                    className="flex w-full items-center gap-3 rounded-lg p-2 text-left transition-colors hover:bg-background disabled:opacity-60"
                  >
                    {colleague.avatarUrl && !brokenAvatars[colleague.id] ? (
                      <img
                        src={colleague.avatarUrl}
                        alt=""
                        onError={() =>
                          setBrokenAvatars((prev) => ({ ...prev, [colleague.id]: true }))
                        }
                        className="size-9 shrink-0 rounded-full border border-border object-cover"
                      />
                    ) : (
                      <span className="flex size-9 shrink-0 items-center justify-center rounded-full bg-navy/10 text-xs font-bold text-navy">
                        {getInitials(colleague.fullName)}
                      </span>
                    )}
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        <p className="truncate text-sm font-bold text-navy">{colleague.fullName}</p>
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
          </Card>
        </div>
      )}

      {creatingForClub && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-chat-room-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-overlay/50 p-4 backdrop-blur-[1px]"
        >
          <Card className="w-full max-w-md p-5 shadow-overlay">
            <div className="flex items-start justify-between gap-2">
              <div>
                <h2 id="create-chat-room-title" className="font-heading text-lg font-bold text-navy">
                  Tạo nhóm chat mới
                </h2>
                <p className="text-xs text-text-muted">Trong {creatingForClub.name}</p>
              </div>
              <button
                type="button"
                onClick={() => setCreatingForClub(null)}
                aria-label="Đóng"
                className="rounded-lg p-1 text-text-muted hover:bg-background hover:text-navy"
              >
                <X className="size-5" />
              </button>
            </div>
            <form onSubmit={handleCreateRoom} className="mt-4 space-y-3">
              <label className="block text-sm font-semibold text-navy">
                Tên nhóm chat *
                <input
                  type="text"
                  required
                  minLength={2}
                  maxLength={80}
                  value={newRoomName}
                  onChange={(e) => setNewRoomName(e.target.value)}
                  placeholder="Ví dụ: Kèo sân thứ 5, Ban tổ chức giải…"
                  className="field-control mt-1.5"
                />
              </label>
              <label className="block text-sm font-semibold text-navy">
                Mô tả ngắn (không bắt buộc)
                <input
                  type="text"
                  maxLength={240}
                  value={newRoomDesc}
                  onChange={(e) => setNewRoomDesc(e.target.value)}
                  placeholder="Mục đích trao đổi của nhóm…"
                  className="field-control mt-1.5"
                />
              </label>
              <div className="flex justify-end gap-2 pt-2">
                <Button type="button" variant="ghost" onClick={() => setCreatingForClub(null)}>
                  Hủy
                </Button>
                <Button type="submit" loading={createRoom.isPending}>
                  Tạo nhóm
                </Button>
              </div>
            </form>
          </Card>
        </div>
      )}

      <ImageLightbox image={lightboxImage} onClose={() => setLightboxImage(null)} />
    </div>
  )
}
