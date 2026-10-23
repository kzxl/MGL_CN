import { QueryClient } from '@tanstack/react-query'

/**
 * QueryClient tối giản cho giai đoạn mock.
 * Khi nối API thật, chỉ chỉnh retry/staleTime tại đây — không đụng UI.
 */
export function createQueryClient(): QueryClient {
  return new QueryClient({
    defaultOptions: {
      queries: {
        retry: 1,
        staleTime: 30_000,
        refetchOnWindowFocus: false,
      },
      mutations: {
        retry: 0,
      },
    },
  })
}
