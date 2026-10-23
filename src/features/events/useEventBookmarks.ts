import { useContext } from 'react'

import {
  EventBookmarksContext,
  type EventBookmarksApi,
} from '@/features/events/EventBookmarksContext'

/** Đọc bookmark API — throw nếu dùng ngoài EventBookmarksProvider (lỗi lập trình, không phải lỗi người dùng). */
export function useEventBookmarks(): EventBookmarksApi {
  const context = useContext(EventBookmarksContext)
  if (!context) {
    throw new Error('useEventBookmarks phải được dùng trong EventBookmarksProvider')
  }
  return context
}
