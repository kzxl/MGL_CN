import { useEffect, useRef } from 'react'
import { useQueryClient } from '@tanstack/react-query'

import { useAuth } from './AuthContext'

/**
 * Xóa cache React Query khi phiên đăng nhập hoặc tập quyền đổi.
 * Tránh dữ liệu nhạy cảm (ví dụ lý do sức khỏe MHC) của người dùng cũ còn
 * sống trong cache và hiển thị cho người đăng nhập sau trên cùng tab.
 */
export function SessionCacheReset() {
  const { session } = useAuth()
  const queryClient = useQueryClient()
  const previousIdentity = useRef<string | undefined>(undefined)
  const identity = session ? `${session.user.id}|${[...session.user.roles].sort().join(',')}` : ''

  useEffect(() => {
    if (previousIdentity.current === undefined) {
      previousIdentity.current = identity
      return
    }
    if (previousIdentity.current !== identity) {
      queryClient.clear()
      previousIdentity.current = identity
    }
  }, [identity, queryClient])

  return null
}
