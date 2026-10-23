import { screen } from '@testing-library/react'
import type { ReactElement } from 'react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AppRoutes } from '@/app/router'
import { clearSession } from '@/features/auth/auth-storage'
import { renderWithProviders } from '@/test/utils'

function renderRoutes(path: string, ui: ReactElement) {
  return renderWithProviders(ui, { route: path })
}

afterEach(() => {
  clearSession()
  vi.unstubAllEnvs()
  vi.resetModules()
})

describe('/dev/ui route', () => {
  it('DEV: route được đăng ký và render trang QA (lazy load)', async () => {
    renderRoutes('/dev/ui', <AppRoutes />)

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /Design System Preview/,
      }),
    ).toBeInTheDocument()
  })

  it('production (DEV === false): route KHÔNG được đăng ký → NotFoundPage', async () => {
    vi.stubEnv('DEV', false)
    vi.resetModules()

    // Import lại router với env production — module cache được reset
    const { AppRoutes: ProductionRoutes } = await import('@/app/router')

    renderRoutes('/dev/ui', <ProductionRoutes />)

    // /dev/ui phải rơi vào wildcard → NotFound
    expect(
      await screen.findByRole('heading', { level: 1, name: 'Không tìm thấy trang' }),
    ).toBeInTheDocument()
    // Trang QA không được render
    expect(screen.queryByRole('heading', { name: /Design System Preview/ })).not.toBeInTheDocument()
    // Auth development controls không tồn tại trong production
    expect(screen.queryByRole('button', { name: /Đăng nhập mock/ })).not.toBeInTheDocument()
  })
})
