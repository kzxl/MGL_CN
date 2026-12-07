import { fireEvent, screen } from '@testing-library/react'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AppRoutes } from '@/app/router'
import { clearSession } from '@/features/auth/auth-storage'
import type { AuthUser } from '@/features/auth/auth-types'
import { renderWithProviders } from '@/test/utils'

const TOKEN_KEY = 'mylan-connect:api-token:v1'
const AUTH_KEY = 'mylan-connect:auth:v1'
const REMEMBERED_CODE_KEY = 'mylan-connect:remembered-employee-code:v1'

const LOGIN_USER: AuthUser = {
  id: 'mlg-mlg00001',
  employeeId: 'MLG00001',
  fullName: 'Nguyễn Văn Test',
  email: 'mlg00001@mylan.local',
  department: 'IT',
  jobTitle: 'Nhân viên',
  site: 'MLG',
  roles: ['EMPLOYEE'],
  completedOnboarding: false,
}

function jsonResponse(status: number, body: unknown): Response {
  return {
    status,
    ok: status >= 200 && status < 300,
    json: () => Promise.resolve(body),
    text: () => Promise.resolve(JSON.stringify(body)),
  } as Response
}

function requestUrl(input: RequestInfo | URL): string {
  if (typeof input === 'string') return input
  return input instanceof URL ? input.href : input.url
}

function loginSuccess() {
  return jsonResponse(200, { token: 'app-token', expiresIn: 900, user: LOGIN_USER })
}

beforeEach(() => {
  localStorage.clear()
  vi.stubEnv('VITE_DATA_SOURCE', 'api')
})

afterEach(() => {
  localStorage.clear()
  clearSession()
  vi.unstubAllGlobals()
  vi.stubEnv('VITE_DATA_SOURCE', 'mock')
})

describe('LoginPage — đăng nhập nội bộ', () => {
  it('chỉ hiển thị đăng nhập bằng mã nhân viên, không còn SSO/OTP', () => {
    renderWithProviders(<AppRoutes />, { route: '/login' })

    expect(screen.getByLabelText('Mã nhân viên')).toBeInTheDocument()
    expect(screen.getByLabelText('Mật khẩu')).toBeInTheDocument()
    expect(screen.getByLabelText('Ghi nhớ mật khẩu')).not.toBeChecked()
    expect(screen.getByRole('button', { name: 'Đăng nhập' })).toBeDisabled()
    expect(screen.queryByText(/Microsoft 365/i)).not.toBeInTheDocument()
    expect(screen.queryByText(/OTP SMS/i)).not.toBeInTheDocument()
  })

  it('ghi nhớ mã nhân viên khi chọn ô ghi nhớ, không lưu mật khẩu trong app', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() => Promise.resolve(loginSuccess())),
    )

    renderWithProviders(<AppRoutes />, { route: '/login' })
    fireEvent.change(screen.getByLabelText('Mã nhân viên'), {
      target: { value: 'mlg00001' },
    })
    fireEvent.change(screen.getByLabelText('Mật khẩu'), {
      target: { value: 'test-password' },
    })
    fireEvent.click(screen.getByLabelText('Ghi nhớ mật khẩu'))
    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }))

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /Chào mừng bạn đến với Mỹ Lan Connect/,
      }),
    ).toBeInTheDocument()
    expect(localStorage.getItem(REMEMBERED_CODE_KEY)).toBe('MLG00001')
    const storedValues = Array.from({ length: localStorage.length }, (_, index) => {
      const key = localStorage.key(index)
      return key ? localStorage.getItem(key) : null
    }).join('|')
    expect(storedValues).not.toContain('test-password')
  })

  it('tự điền mã nhân viên đã ghi nhớ ở lần đăng nhập sau', () => {
    localStorage.setItem(REMEMBERED_CODE_KEY, 'MLG00001')

    renderWithProviders(<AppRoutes />, { route: '/login' })

    expect(screen.getByLabelText('Mã nhân viên')).toHaveValue('MLG00001')
    expect(screen.getByLabelText('Ghi nhớ mật khẩu')).toBeChecked()
  })

  it('đăng nhập thành công → lưu phiên và chuyển sang onboarding', async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      expect(requestUrl(input)).toContain('/api/auth/internal-login')
      return Promise.resolve(loginSuccess())
    })
    vi.stubGlobal('fetch', fetchMock)

    renderWithProviders(<AppRoutes />, { route: '/login' })
    fireEvent.change(screen.getByLabelText('Mã nhân viên'), {
      target: { value: 'MLG00001' },
    })
    fireEvent.change(screen.getByLabelText('Mật khẩu'), {
      target: { value: 'test-password' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }))

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /Chào mừng bạn đến với Mỹ Lan Connect/,
      }),
    ).toBeInTheDocument()
    expect(localStorage.getItem(TOKEN_KEY)).toBe('app-token')
    expect(localStorage.getItem(AUTH_KEY)).toContain('MLG00001')
  })

  it('tài khoản bật 2FA → hiện bước nhập mã rồi mới vào app', async () => {
    const fetchMock = vi.fn((input: RequestInfo | URL) => {
      const url = requestUrl(input)
      if (url.endsWith('/api/auth/internal-login/2fa')) return Promise.resolve(loginSuccess())
      return Promise.resolve(
        jsonResponse(200, {
          requiresTwoFactor: true,
          employeeCode: 'MLG00001',
          message: 'Tài khoản đã bật 2FA.',
        }),
      )
    })
    vi.stubGlobal('fetch', fetchMock)

    renderWithProviders(<AppRoutes />, { route: '/login' })
    fireEvent.change(screen.getByLabelText('Mã nhân viên'), {
      target: { value: 'MLG00001' },
    })
    fireEvent.change(screen.getByLabelText('Mật khẩu'), {
      target: { value: 'test-password' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }))

    const codeInput = await screen.findByLabelText('Mã xác thực (6 số)')
    expect(screen.getByText('Tài khoản đã bật 2FA.')).toBeInTheDocument()
    fireEvent.change(codeInput, { target: { value: '654321' } })
    fireEvent.click(screen.getByRole('button', { name: /Xác thực & vào không gian/ }))

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /Chào mừng bạn đến với Mỹ Lan Connect/,
      }),
    ).toBeInTheDocument()
    expect(fetchMock).toHaveBeenCalledTimes(2)
  })

  it('sai mật khẩu → hiển thị thông báo từ backend', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          jsonResponse(401, {
            error: 'INVALID_CREDENTIALS',
            message: 'Mật khẩu không chính xác.',
          }),
        ),
      ),
    )

    renderWithProviders(<AppRoutes />, { route: '/login' })
    fireEvent.change(screen.getByLabelText('Mã nhân viên'), {
      target: { value: 'MLG00001' },
    })
    fireEvent.change(screen.getByLabelText('Mật khẩu'), {
      target: { value: 'sai-mat-khau' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Mật khẩu không chính xác.')
    expect(screen.getByLabelText('Mã nhân viên')).toBeInTheDocument()
  })

  it('bị giới hạn tần suất → hiển thị thông báo rate limit', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(() =>
        Promise.resolve(
          jsonResponse(429, {
            error: 'RATE_LIMITED',
            message: 'Quá nhiều lần thử đăng nhập. Vui lòng thử lại sau ít phút.',
          }),
        ),
      ),
    )

    renderWithProviders(<AppRoutes />, { route: '/login' })
    fireEvent.change(screen.getByLabelText('Mã nhân viên'), {
      target: { value: 'MLG00001' },
    })
    fireEvent.change(screen.getByLabelText('Mật khẩu'), {
      target: { value: 'test-password' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Quá nhiều lần thử đăng nhập')
  })
})

describe('LoginPage — phiên đã đăng nhập', () => {
  it('authenticated mở /login và đã onboarding → chuyển về /', async () => {
    vi.stubEnv('VITE_DATA_SOURCE', 'mock')
    renderWithProviders(<AppRoutes />, { route: '/login', authed: true })

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /Chào buổi (sáng|chiều|tối), Minh Anh/,
      }),
    ).toBeInTheDocument()
  })
})
