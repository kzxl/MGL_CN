import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { eventKeys } from '@/features/events/event-query'
import { getRegistrationService } from '@/features/events/registration/registration-service'
import type {
  EventRegistration,
  RegisterEventInput,
} from '@/features/events/registration/registration-types'

/** Query keys thống nhất — đổi sang API thật chỉ cần giữ shape này. */
export const registrationKeys = {
  all: ['registrations'] as const,
  mine: (employeeId: string) => ['registrations', 'mine', employeeId] as const,
}

/** Danh sách registration của employee hiện tại. */
export function useMyRegistrations(employeeId: string | undefined) {
  return useQuery({
    queryKey: registrationKeys.mine(employeeId ?? ''),
    queryFn: () => getRegistrationService().getMyRegistrations(employeeId ?? ''),
    enabled: Boolean(employeeId),
  })
}

/**
 * Invalidate sau mutation để /events, /events/:id, /my-tickets
 * và /my-tickets/:id đồng bộ trạng thái mới nhất.
 */
function useInvalidateAfterRegistration() {
  const queryClient = useQueryClient()
  return async () => {
    await Promise.all([
      queryClient.invalidateQueries({ queryKey: registrationKeys.all }),
      queryClient.invalidateQueries({ queryKey: eventKeys.all }),
    ])
  }
}

export function useRegisterMutation() {
  const invalidate = useInvalidateAfterRegistration()
  return useMutation({
    mutationFn: (input: RegisterEventInput) => getRegistrationService().register(input),
    onSuccess: invalidate,
  })
}

export function useCancelRegistrationMutation() {
  const invalidate = useInvalidateAfterRegistration()
  return useMutation({
    mutationFn: ({ registrationId, employeeId }: { registrationId: string; employeeId: string }) =>
      getRegistrationService().cancel(registrationId, employeeId),
    onSuccess: invalidate,
  })
}

export type { EventRegistration, RegisterEventInput }
