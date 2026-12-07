import { useQuery } from '@tanstack/react-query'

import { getColleagues } from './colleague-service'
import { getEmployeeProfile } from './profile-service'

export const colleagueKeys = {
  all: ['colleagues'] as const,
  list: (query: string) => ['colleagues', 'list', query] as const,
  profile: (identifier: string) => ['colleagues', 'profile', identifier] as const,
}

export function useColleagues(query = '') {
  const normalized = query.trim()
  return useQuery({
    queryKey: colleagueKeys.list(normalized),
    queryFn: () => getColleagues(normalized),
    staleTime: 60_000,
  })
}

export function useColleagueProfile(identifier?: string) {
  const cleanId = identifier?.trim() ?? ''
  return useQuery({
    queryKey: colleagueKeys.profile(cleanId),
    queryFn: () => getEmployeeProfile(cleanId),
    enabled: Boolean(cleanId),
    staleTime: 30_000,
  })
}
