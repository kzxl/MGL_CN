import { useCallback, useMemo, useState, type ReactNode } from 'react'

import {
  EventBookmarksContext,
  type EventBookmarkSeed,
  type EventBookmarksApi,
} from '@/features/events/EventBookmarksContext'

export interface EventBookmarksProviderProps {
  children: ReactNode
}

/**
 * Quản lý bookmark theo event.id bằng Map override trong phiên:
 * - Chỉ lưu các sự kiện người dùng đã toggle.
 * - Sự kiện chưa từng toggle đọc từ event.isSaved gốc
 *   (khởi tạo từ mock data mà KHÔNG import dataset vào provider —
 *   dataset vẫn nằm trong events chunk).
 *
 * Vấn đề giải quyết: detail chỉ đổi :eventId (không remount),
 * state boolean local bị kế thừa từ event A sang event B —
 * Map tra theo id tách trạng thái từng sự kiện.
 */
export function EventBookmarksProvider({ children }: EventBookmarksProviderProps) {
  // Map mới mỗi toggle để consumer re-render nhất quán.
  const [overrides, setOverrides] = useState<ReadonlyMap<string, boolean>>(() => new Map())

  const isSaved = useCallback(
    (event: EventBookmarkSeed): boolean => overrides.get(event.id) ?? event.isSaved,
    [overrides],
  )

  const toggleSave = useCallback(
    (event: EventBookmarkSeed): boolean => {
      const next = !(overrides.get(event.id) ?? event.isSaved)
      setOverrides((prev) => {
        const map = new Map(prev)
        map.set(event.id, next)
        return map
      })
      // React chạy updater đồng bộ trong event handler → giá trị mới đã được ghi nhận
      return next
    },
    [overrides],
  )

  const value = useMemo<EventBookmarksApi>(() => ({ isSaved, toggleSave }), [isSaved, toggleSave])

  return <EventBookmarksContext.Provider value={value}>{children}</EventBookmarksContext.Provider>
}
