import { act, fireEvent, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AppRoutes } from '@/app/router'
import { clearSession } from '@/features/auth/auth-storage'
import { renderWithProviders } from '@/test/utils'

afterEach(() => {
  vi.useRealTimers()
  clearSession()
})

/** Tiến time mock (SSO/OTP trễ 500–800ms). */
async function advanceMockNetwork() {
  await act(async () => {
    vi.advanceTimersByTime(1000)
    await Promise.resolve()
  })
}

describe('LoginPage — SSO mock', () => {
  it('user chưa onboarding → điều hướng /onboarding', async () => {
    vi.useFakeTimers()
    renderWithProviders(<AppRoutes />, { route: '/login' })

    fireEvent.click(screen.getByRole('button', { name: /Tài khoản Tập đoàn Mỹ Lan/ }))
    await advanceMockNetwork()

    expect(
      screen.getByRole('heading', { level: 1, name: /Chào mừng bạn đến với Mỹ Lan Connect/ }),
    ).toBeInTheDocument()
  })

  it('loading state: nút SSO có aria-busy khi đang đăng nhập', async () => {
    vi.useFakeTimers()
    renderWithProviders(<AppRoutes />, { route: '/login' })

    const ssoButton = screen.getByRole('button', { name: /Tài khoản Tập đoàn Mỹ Lan/ })
    fireEvent.click(ssoButton)

    expect(ssoButton).toHaveAttribute('aria-busy', 'true')
    expect(ssoButton).toBeDisabled()

    await advanceMockNetwork()
  })

  it('authenticated mở /login và đã onboarding → chuyển về /', async () => {
    renderWithProviders(<AppRoutes />, { route: '/login', authed: true })

    expect(
      await screen.findByRole('heading', { level: 1, name: /Chào buổi sáng, Minh Anh/ }),
    ).toBeInTheDocument()
  })
})

describe('LoginPage — OTP mock', () => {
  function startOtpFlow(employeeId: string) {
    fireEvent.click(screen.getByRole('button', { name: 'Đăng nhập bằng Mã nhân viên & OTP SMS' }))
    fireEvent.change(screen.getByLabelText('Mã số nhân viên (MLG-ID)'), {
      target: { value: employeeId },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Gửi mã OTP' }))
  }

  it('mã nhân viên sai → hiển thị lỗi bằng text', async () => {
    vi.useFakeTimers()
    renderWithProviders(<AppRoutes />, { route: '/login' })

    startOtpFlow('ML-9999-999')
    await advanceMockNetwork()

    expect(screen.getByRole('alert')).toHaveTextContent('Không tìm thấy mã nhân viên')
    // Vẫn ở bước 1
    expect(screen.getByLabelText('Mã số nhân viên (MLG-ID)')).toBeInTheDocument()
  })

  it('OTP sai → hiển thị lỗi, không đăng nhập', async () => {
    vi.useFakeTimers()
    renderWithProviders(<AppRoutes />, { route: '/login' })

    startOtpFlow('ML-2022-084')
    await advanceMockNetwork()

    // Bước 2: ô OTP
    const otpInput = screen.getByLabelText('Mã OTP gồm 6 số')
    fireEvent.change(otpInput, { target: { value: '123456' } })
    fireEvent.click(screen.getByRole('button', { name: /Xác thực & Vào không gian/ }))
    await advanceMockNetwork()

    expect(screen.getByRole('alert')).toHaveTextContent('Mã OTP không đúng')
    expect(screen.getByLabelText('Mã OTP gồm 6 số')).toBeInTheDocument()
  })

  it('OTP đúng (202626) → đăng nhập, chưa onboarding → /onboarding', async () => {
    vi.useFakeTimers()
    renderWithProviders(<AppRoutes />, { route: '/login' })

    startOtpFlow('ML-2022-084')
    await advanceMockNetwork()

    fireEvent.change(screen.getByLabelText('Mã OTP gồm 6 số'), {
      target: { value: '202626' },
    })
    fireEvent.click(screen.getByRole('button', { name: /Xác thực & Vào không gian/ }))
    await advanceMockNetwork()

    expect(
      screen.getByRole('heading', { level: 1, name: /Chào mừng bạn đến với Mỹ Lan Connect/ }),
    ).toBeInTheDocument()
  })

  it('nút Quay lại trả về bước nhập mã nhân viên, giữ panel OTP', async () => {
    vi.useFakeTimers()
    renderWithProviders(<AppRoutes />, { route: '/login' })

    startOtpFlow('ML-2022-084')
    await advanceMockNetwork()

    fireEvent.click(screen.getByRole('button', { name: 'Quay lại' }))

    expect(screen.getByLabelText('Mã số nhân viên (MLG-ID)')).toHaveValue('ML-2022-084')
    expect(screen.queryByLabelText('Mã OTP gồm 6 số')).not.toBeInTheDocument()
  })
})
