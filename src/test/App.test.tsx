import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { App } from '@/app/App'
import { clearSession } from '@/features/auth/auth-storage'

afterEach(() => {
  clearSession()
})

describe('App', () => {
  it('render không crash — chưa đăng nhập thì thấy trang đăng nhập', () => {
    clearSession()
    render(<App />)
    // Route "/" bảo vệ bằng guard → redirect /login
    expect(
      screen.getByRole('heading', { level: 1, name: /Chào mừng bạn về với ngôi nhà chung/ }),
    ).toBeInTheDocument()
  })
})
