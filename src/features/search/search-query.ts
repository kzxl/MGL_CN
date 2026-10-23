import { useQuery } from '@tanstack/react-query'

import { isApiMode } from '@/lib/api-client'
import { EMPTY_SEARCH_RESULTS, mockSearch, searchGlobal } from './search-service'

export const searchKeys = {
  all: ['search'] as const,
  query: (query: string) => ['search', query] as const,
}

export function useGlobalSearch(query: string) {
  const normalized = query.trim()
  const apiMode = isApiMode()
  return useQuery({
    queryKey: searchKeys.query(normalized),
    queryFn: () => searchGlobal(normalized),
    enabled: apiMode ? normalized.length > 0 : true,
    staleTime: apiMode ? 30_000 : Infinity,
    placeholderData: EMPTY_SEARCH_RESULTS,
    initialData: apiMode ? undefined : () => mockSearch(normalized),
  })
}
