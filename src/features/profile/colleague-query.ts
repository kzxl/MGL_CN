import { useQuery } from '@tanstack/react-query'

import { getColleagues } from './colleague-service'

export const colleagueKeys = {
  all: ['colleagues'] as const,
  list: (query: string) => ['colleagues', 'list', query] as const,
}

export function useColleagues(query = '') {
  const normalized = query.trim()
  return useQuery({
    queryKey: colleagueKeys.list(normalized),
    queryFn: () => getColleagues(normalized),
    staleTime: 60_000,
  })
}
