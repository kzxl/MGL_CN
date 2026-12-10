import { useEffect, useRef } from 'react'
import { useNavigate } from 'react-router-dom'

import { useToast } from '@/components/ui/toast-context'
import {
  useChatRooms,
  useDirectThreads,
  useSupportThreads,
} from '@/features/chat/chat-query'
import { useNotifications } from '@/features/engagement/engagement-query'
import {
  playMessageChime,
  playNotificationChime,
  showBrowserNotification,
} from '@/lib/notification-sound'

/**
 * Bộ theo dõi thông báo & tin nhắn mới theo thời gian thực:
 * - Phát âm thanh nhẹ (Web Audio) khi có tin nhắn hoặc thông báo mới.
 * - Hiển thị toast nổi ngay trong web và Desktop Notification nếu người dùng đã cấp quyền.
 * - Cập nhật số lượng chưa đọc lên tiêu đề tab trình duyệt: `(N) Mỹ Lan Connect`.
 */
export function LiveAlertWatcher() {
  const { toast } = useToast()
  const navigate = useNavigate()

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
      playNotificationChime()
      toast(latest ? `🔔 ${latest.title}` : '🔔 Bạn có thông báo mới trên Mỹ Lan Connect', {
        variant: 'info',
      })
      if (document.hidden && latest) {
        showBrowserNotification(latest.title, latest.description, () => {
          void navigate(latest.href || '/notifications')
        })
      }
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

      let title = '💬 Bạn có tin nhắn mới'
      let body = 'Mở MLG Chat để xem và phản hồi ngay.'
      let href = '/chat'

      if (unreadDirect) {
        title = `💬 Tin nhắn mới từ ${unreadDirect.partnerName}`
        body = unreadDirect.lastMessage?.content || 'Đã gửi một hình ảnh'
        href = `/chat?dm=${unreadDirect.id}`
      } else if (unreadRoom) {
        title = `💬 ${unreadRoom.clubName} (#${unreadRoom.name})`
        body = unreadRoom.lastMessage
          ? `${unreadRoom.lastMessage.senderName}: ${unreadRoom.lastMessage.content}`
          : 'Có tin nhắn mới trong nhóm CLB'
        href = `/chat?club=${unreadRoom.clubId}&room=${unreadRoom.id}`
      } else if (unreadSupport) {
        title = `🎧 Hỗ trợ nhân viên · ${unreadSupport.employeeName}`
        body = unreadSupport.lastMessage?.content || 'Có tin nhắn hỗ trợ mới'
        href = `/chat?support=${unreadSupport.id}`
      }

      toast(title, { variant: 'info' })
      if (document.hidden) {
        showBrowserNotification(title, body, () => {
          void navigate(href)
        })
      }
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

  return null
}
