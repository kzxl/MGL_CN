import { useEffect } from 'react'

import { useToast } from '@/components/ui/toast-context'

const ROLES_CHANGED_EVENT = 'mylan-connect:roles-changed'

/** Thông báo cho người dùng khi quyền truy cập vừa thay đổi ở request kế tiếp. */
export function RoleChangeNotifier() {
  const { toast } = useToast()

  useEffect(() => {
    const notify = () => toast('Quyền truy cập của bạn vừa được cập nhật.', { variant: 'info' })
    window.addEventListener(ROLES_CHANGED_EVENT, notify)
    return () => window.removeEventListener(ROLES_CHANGED_EVENT, notify)
  }, [toast])

  return null
}
