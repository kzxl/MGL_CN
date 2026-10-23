import { useQuery } from '@tanstack/react-query'

import {
  createMockAdminMetrics,
  createMockAdminReport,
  getAdminMetrics,
  getAdminReport,
} from './admin-insights-service'
import { isApiMode } from '@/lib/api-client'

export const adminInsightKeys = {
  metrics: ['admin', 'metrics'] as const,
  report: ['admin', 'report'] as const,
}

export function useAdminMetrics() {
  return useQuery({
    queryKey: adminInsightKeys.metrics,
    queryFn: getAdminMetrics,
    initialData: isApiMode() ? undefined : createMockAdminMetrics(),
    staleTime: 30_000,
  })
}

export function useAdminReport() {
  return useQuery({
    queryKey: adminInsightKeys.report,
    queryFn: getAdminReport,
    initialData: isApiMode() ? undefined : createMockAdminReport(),
    staleTime: 30_000,
  })
}
