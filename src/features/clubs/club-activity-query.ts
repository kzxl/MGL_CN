import { useQuery } from '@tanstack/react-query'

import { getClubActivityStats } from './club-activity-service'

export const clubActivityKeys = {
  all: ['clubs', 'activity-stats'] as const,
  range: (from: string, to: string) => [...clubActivityKeys.all, from, to] as const,
}

export function useClubActivityStats(from: string, to: string) {
  return useQuery({
    queryKey: clubActivityKeys.range(from, to),
    queryFn: () => getClubActivityStats(from, to),
  })
}
