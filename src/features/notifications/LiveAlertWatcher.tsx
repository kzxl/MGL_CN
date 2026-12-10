import { BellRing, X } from 'lucide-react'
import { useEffect, useRef, useState } from 'react'
import { useNavigate } from 'react-router-dom'

import { useToast } from '@/components/ui/toast-context'
import {
  useChatRooms,
  useDirectThreads,
  useSupportThreads,
} from '@/features/chat/chat-query'
import { useNotifications } from '@/features/engagement/engagement-query'
import {
  getBrowserNotificationPermission,
  playMessageChime,
  playNotificationChime,
  requestBrowserNotificationPermission,
  showBrowserNotification,
} from '@/lib/notification-sound'

const DISMISS_KEY = 'mylan-connect:desktop-notif-banner-dismissed:v1'

/**
 * Bộ theo dõi thông báo & tin nhắn mới theo thời gian thực:
 * - Phát âm thanh nhẹ (Web Audio) khi có tin nhắn hoặc thông báo mới.
 * - Hiển thị toast nổi trong web VÀ bật thông báo nổi trực tiếp ra màn hình thiết bị (OS/Desktop Notification).
 * - Cập nhật số lượng chưa đọc lên tiêu đề tab trình duyệt: `(N) Mỹ Lan Connect`.
 */
export function LiveAlertWatcher() {
  const { toast } = useToast()
  const navigate = useNavigate()
  const [permission, setPermission] = useState(() => getBrowserNotificationPermission())
  const [bannerDismissed, setBannerDismissed] = useState(() => {
    try {
      return window.sessionStorage.getItem(DISMISS_KEY) === '1'
    } catch {
      return false
    }
  })

  const notificationsQuery = useNotifications()
  const roomsQuery = useChatRooms()
  const directQuery = useDirectThreads()
  const supportQuery = useSupportThreads()

  const notifUnread = notificationsQuery.data?.filter((item) => !item.read).length ?? 0
  const chatUnread =
    (roomsQuery.data?.totalUnread ?? 0) +
    (directQuery.data?.totalUnread ?? 0) +
    (supportQuery.data?.totalUnread ?? 0)

  const prevNotifRef = useRef<number | null>(null)
  const prevChatRef = useRef<number | null>(null)

  // Cập nhật tiêu đề tab trình duyệt khi có tin nhắn / thông báo chưa đọc
  useEffect(() => {
    const total = notifUnread + chatUnread
    const baseTitle = 'Mỹ Lan Connect'
    document.title = total > 0 ? `(${total > 99 ? '99+' : total}) ${baseTitle}` : baseTitle
    return () => {
      document.title = baseTitle
    }
  }, [notifUnread, chatUnread])

  // Theo dõi thông báo mới
  useEffect(() => {
    if (!notificationsQuery.isSuccess) return
    if (prevNotifRef.current === null) {
      prevNotifRef.current = notifUnread
      return
    }
    if (notifUnread > prevNotifRef.current) {
      const latest = notificationsQuery.data?.find((item) => !item.read)
      const title = latest ? latest.title : 'Thông báo mới trên Mỹ Lan Connect'
      const body = latest?.description || 'Bấm để xem chi tiết.'
      const href = latest?.href || '/notifications'

      playNotificationChime()
      toast(`🔔 ${title}`, { variant: 'info' })
      showBrowserNotification(
        `Mỹ Lan Connect · ${title}`,
        body,
        () => {
          void navigate(href)
        },
        latest ? `notif-${latest.id}` : 'notif-latest',
      )
    }
    prevNotifRef.current = notifUnread
  }, [notifUnread, notificationsQuery.isSuccess, notificationsQuery.data, toast, navigate])

  // Theo dõi tin nhắn chat mới (CLB, 1-1, Hỗ trợ)
  useEffect(() => {
    if (!roomsQuery.isSuccess && !directQuery.isSuccess && !supportQuery.isSuccess) return
    if (prevChatRef.current === null) {
      prevChatRef.current = chatUnread
      return
    }
    if (chatUnread > prevChatRef.current) {
      playMessageChime()
      const unreadDirect = directQuery.data?.threads.find((t) => t.unreadCount > 0)
      const unreadRoom = roomsQuery.data?.rooms.find((r) => r.unreadCount > 0)
      const unreadSupport = supportQuery.data?.threads.find((t) => t.unreadCount > 0)

      let title = 'Tin nhắn mới trên MLG Chat'
      let body = 'Mở MLG Chat để xem và phản hồi ngay.'
      let href = '/chat'
      let tag = 'chat-latest'

      if (unreadDirect) {
        title = `Tin nhắn từ ${unreadDirect.partnerName}`
        body = unreadDirect.lastMessage?.content || 'Đã gửi một hình ảnh'
        href = `/chat?dm=${unreadDirect.id}`
        tag = `dm-${unreadDirect.id}`
      } else if (unreadRoom) {
        title = `${unreadRoom.clubName} (#${unreadRoom.name})`
        body = unreadRoom.lastMessage
          ? `${unreadRoom.lastMessage.senderName}: ${unreadRoom.lastMessage.content}`
          : 'Có tin nhắn mới trong nhóm CLB'
        href = `/chat?club=${unreadRoom.clubId}&room=${unreadRoom.id}`
        tag = `club-${unreadRoom.id}`
      } else if (unreadSupport) {
        title = `Hỗ trợ nhân viên · ${unreadSupport.employeeName}`
        body = unreadSupport.lastMessage?.content || 'Có tin nhắn hỗ trợ mới'
        href = `/chat?support=${unreadSupport.id}`
        tag = `support-${unreadSupport.id}`
      }

      toast(`💬 ${title}`, { variant: 'info' })
      showBrowserNotification(
        title,
        body,
        () => {
          void navigate(href)
        },
        tag,
      )
    }
    prevChatRef.current = chatUnread
  }, [
    chatUnread,
    roomsQuery.isSuccess,
    roomsQuery.data,
    directQuery.isSuccess,
    directQuery.data,
    supportQuery.isSuccess,
    supportQuery.data,
    toast,
    navigate,
  ])

  async function handleEnableDeviceNotifications() {
    const nextPerm = await requestBrowserNotificationPermission()
    setPermission(nextPerm)
    if (nextPerm === 'granted') {
      playNotificationChime()
      showBrowserNotification(
        'Mỹ Lan Connect đã bật thông báo nổi!',
        'Từ giờ mọi tin nhắn & thông báo mới sẽ hiện trực tiếp lên màn hình thiết bị của bạn.',
        undefined,
        'mlg-welcome-notif',
      )
      toast('Đã bật thông báo nổi ra màn hình thiết bị!', { variant: 'success' })
    } else if (nextPerm === 'denied') {
      toast('Trình duyệt đang chặn thông báo. Vui lòng bật lại ở biểu tượng ổ khóa trên thanh địa chỉ.', {
        variant: 'error',
      })
    }
  }

  function handleDismissBanner() {
    setBannerDismissed(true)
    try {
      window.sessionStorage.setItem(DISMISS_KEY, '1')
    } catch {
      // ignore
    }
  }

  if (permission !== 'default' || bannerDismissed) return null

  return (
    <div className="fixed right-4 top-20 z-[95] w-[calc(100vw-2rem)] max-w-sm rounded-2xl border border-primary/30 bg-surface p-3.5 shadow-overlay print:hidden sm:right-6">
      <div className="flex items-start gap-3">
        <span className="flex size-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
          <BellRing aria-hidden="true" className="size-5" />
        </span>
        <div className="min-w-0 flex-1">
          <p className="text-sm font-bold text-navy">Bật thông báo nổi ra màn hình?</p>
          <p className="mt-0.5 text-xs text-text-muted">
            Nhận ngay tin nhắn &amp; thông báo mới nhảy ra góc màn hình máy tính/điện thoại.
          </p>
          <div className="mt-2.5 flex items-center gap-2">
            <button
              type="button"
              onClick={() => void handleEnableDeviceNotifications()}
              className="rounded-lg bg-primary px-3 py-1.5 text-xs font-bold text-white transition-colors hover:bg-primary-strong"
            >
              Bật ngay
            </button>
            <button
              type="button"
              onClick={handleDismissBanner}
              className="rounded-lg px-2.5 py-1.5 text-xs font-semibold text-text-muted hover:bg-background hover:text-navy"
            >
              Để sau
            </button>
          </div>
        </div>
        <button
          type="button"
          aria-label="Đóng gợi ý"
          onClick={handleDismissBanner}
          className="rounded-full p-1 text-text-muted hover:bg-background hover:text-navy"
        >
          <X className="size-4" />
        </button>
      </div>
    </div>
  )
}
