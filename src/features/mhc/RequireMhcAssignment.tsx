import type { ReactNode } from 'react'
import { Navigate, useLocation } from 'react-router-dom'

import { CenteredSpinner } from '@/components/ui/CenteredSpinner'
import { useMhcMe } from '@/features/mhc/mhc-query'

/**
 * Hội viên MHC đang hoạt động nhưng chưa chọn CLB sẽ bị chặn tại
 * /mhc/select-club cho đến khi hoàn tất. Nhân viên thường không bị ảnh hưởng.
 */
export function RequireMhcAssignment({ children }: { children: ReactNode }) {
  const meQuery = useMhcMe()
  const location = useLocation()

  if (meQuery.isPending) return <CenteredSpinner label="Đang kiểm tra hội viên MHC…" />

  // Lỗi mạng/API không nên khóa toàn bộ ứng dụng; trang /mhc sẽ hiển thị lỗi riêng.
  if (meQuery.isError) return children

  if (meQuery.data?.requiredSelection && meQuery.data.eligibleClubs.length > 0) {
    return (
      <Navigate
        to="/mhc/select-club"
        replace
        state={{ from: `${location.pathname}${location.search}` }}
      />
    )
  }

  return children
}
