import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { engagementService } from '@/features/engagement/engagement-service'
import type {
  NotificationCategory,
  SendAppreciationInput,
} from '@/features/engagement/engagement-types'

export const engagementKeys = {
  appreciations: (employeeId: string) => ['engagement', 'appreciations', employeeId] as const,
  notifications: () => ['engagement', 'notifications'] as const,
}

export function useAppreciations(employeeId: string) {
  return useQuery({
    queryKey: engagementKeys.appreciations(employeeId),
    queryFn: () => engagementService.getAppreciations(employeeId),
  })
}

export function useSendAppreciation() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: (input: SendAppreciationInput) => engagementService.sendAppreciation(input),
    onSuccess: (item) => {
      void client.invalidateQueries({ queryKey: engagementKeys.appreciations(item.toEmployeeId) })
      void client.invalidateQueries({ queryKey: engagementKeys.notifications() })
    },
  })
}

export function useNotifications(category?: NotificationCategory | 'UNREAD') {
  return useQuery({
    queryKey: [...engagementKeys.notifications(), category ?? 'ALL'],
    queryFn: () => engagementService.getNotifications(category),
    refetchInterval: 20_000,
  })
}

export function useNotificationActions() {
  const client = useQueryClient()
  const refresh = () => client.invalidateQueries({ queryKey: engagementKeys.notifications() })
  return {
    markRead: useMutation({
      mutationFn: (id: string) => engagementService.markRead(id),
      onSuccess: refresh,
    }),
    markAllRead: useMutation({
      mutationFn: () => engagementService.markAllRead(),
      onSuccess: refresh,
    }),
  }
}
