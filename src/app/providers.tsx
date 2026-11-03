import { QueryClientProvider } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import { BrowserRouter } from 'react-router-dom'

import { ErrorBoundary } from '@/app/ErrorBoundary'
import { ToastProvider } from '@/components/ui/Toast'
import { AuthProvider } from '@/features/auth/AuthProvider'
import { RoleChangeNotifier } from '@/features/auth/RoleChangeNotifier'
import { SessionCacheReset } from '@/features/auth/SessionCacheReset'
import { EventBookmarksProvider } from '@/features/events/EventBookmarksProvider'
import { createQueryClient } from '@/lib/queryClient'

const queryClient = createQueryClient()

/**
 * Providers cấp ứng dụng:
 * ErrorBoundary > Router > Auth > Query > Toast > Bookmarks.
 * AuthProvider nằm trong BrowserRouter để các guard dùng location nếu cần.
 * EventBookmarksProvider không phụ thuộc auth và không import mock dataset
 * (chỉ Map override trong-memory) nên an toàn khi đặt ở cấp cao nhất.
 */
export function AppProviders({ children }: { children: ReactNode }) {
  return (
    <ErrorBoundary>
      <BrowserRouter>
        <AuthProvider>
          <QueryClientProvider client={queryClient}>
            <ToastProvider>
              <SessionCacheReset />
              <RoleChangeNotifier />
              <EventBookmarksProvider>{children}</EventBookmarksProvider>
            </ToastProvider>
          </QueryClientProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  )
}
