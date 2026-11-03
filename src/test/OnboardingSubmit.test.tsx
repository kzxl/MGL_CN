import { fireEvent, render, screen, waitFor } from '@testing-library/react'
import { useState } from 'react'
import { MemoryRouter } from 'react-router-dom'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { AuthContext, useAuth, type AuthContextValue } from '@/features/auth/AuthContext'
import { OnboardingPage } from '@/features/auth/OnboardingPage'
import type { OnboardingData } from '@/features/auth/auth-types'
import { AUTH_STORAGE_KEY, clearSession } from '@/features/auth/auth-storage'
import { createMockSession } from '@/features/auth/mock-auth-service'
import { renderWithProviders } from '@/test/utils'

afterEach(() => {
  clearSession()
  vi.restoreAllMocks()
})

const SAMPLE_ONBOARDING: OnboardingData = {
  interests: ['Sách & Trà', 'AI & Công nghệ', 'Chạy bộ EcoRun'],
  timeSlots: ['Sau giờ làm'],
  communitySuggestions: ['club-sach-tra'],
  notifications: {
    eventReminders: true,
    clubUpdates: true,
    appreciationFromColleagues: true,
    syncTeamsCalendar: false,
  },
}

function createFakeAuth(overrides: Partial<AuthContextValue> = {}): AuthContextValue {
  const session = createMockSession(false)
  return {
    session,
    user: session.user,
    isAuthenticated: true,
    isLoading: false,
    loginWithMicrosoftMock: vi.fn(() => Promise.resolve(session.user)),
    loginWithInternalAccount: vi.fn(() =>
      Promise.resolve({ kind: 'authenticated' as const, user: session.user }),
    ),
    verifyInternalTwoFactor: vi.fn(() => Promise.resolve(session.user)),
    loginWithMicrosoftSso: vi.fn(() => Promise.resolve(session.user)),
    requestOtp: vi.fn(() => Promise.resolve()),
    verifyOtp: vi.fn(() => Promise.resolve(session.user)),
    completeOnboarding: vi.fn(() => Promise.resolve()),
    updateProfileMedia: vi.fn(),
    logout: vi.fn(),
    resetMockSession: vi.fn(),
    setOnboardingCompletedMock: vi.fn(),
    ...overrides,
  }
}

function renderOnboardingWithAuth(auth: AuthContextValue) {
  return render(
    <AuthContext.Provider value={auth}>
      <MemoryRouter initialEntries={['/onboarding']}>
        <OnboardingPage />
      </MemoryRouter>
    </AuthContext.Provider>,
  )
}

/** Đi từ bước 1 đến bước 4 (đủ điều kiện hợp lệ). */
function goToStep4() {
  fireEvent.click(screen.getByRole('button', { name: /Xác nhận & Tiếp tục/ }))
  fireEvent.click(screen.getByRole('button', { name: 'Cầu lông & Thể thao', pressed: false }))
  fireEvent.click(screen.getByRole('button', { name: 'Sách & Trà', pressed: false }))
  fireEvent.click(screen.getByRole('button', { name: 'AI & Công nghệ', pressed: false }))
  fireEvent.click(screen.getByRole('button', { name: 'Sau giờ làm', pressed: false }))
  fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }))
  fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }))
  expect(
    screen.getByRole('heading', { level: 1, name: /Thông báo & hoàn tất/i }),
  ).toBeInTheDocument()
}

describe('OnboardingPage — submit hoàn tất/bỏ qua', () => {
  it('trong lúc lưu: disable cả hai nút, nút hoàn tất có aria-busy', async () => {
    // Promise không bao giờ resolve — giữ trạng thái loading để test
    const auth = createFakeAuth({
      completeOnboarding: vi.fn(() => new Promise<void>(() => {})),
    })
    renderOnboardingWithAuth(auth)
    goToStep4()

    fireEvent.click(screen.getByRole('button', { name: /Hoàn tất & Khám phá/ }))

    const finishButton = screen.getByRole('button', { name: /Hoàn tất & Khám phá/ })
    await waitFor(() => expect(finishButton).toHaveAttribute('aria-busy', 'true'))
    expect(finishButton).toBeDisabled()
    expect(screen.getByRole('button', { name: /Bỏ qua thiết lập/ })).toBeDisabled()
    expect(auth.completeOnboarding).toHaveBeenCalledTimes(1)
  })

  it('chống double-submit: bấm nhiều lần (kể cả Bỏ qua) chỉ gọi completeOnboarding một lần', () => {
    const completeOnboarding = vi.fn(() => new Promise<void>(() => {}))
    const auth = createFakeAuth({ completeOnboarding })
    renderOnboardingWithAuth(auth)
    goToStep4()

    const finishButton = screen.getByRole('button', { name: /Hoàn tất & Khám phá/ })
    fireEvent.click(finishButton)
    fireEvent.click(finishButton)
    fireEvent.click(finishButton)
    fireEvent.click(screen.getByRole('button', { name: /Bỏ qua thiết lập/ }))

    expect(completeOnboarding).toHaveBeenCalledTimes(1)
  })

  it('completeOnboarding thất bại → role="alert", focus vào lỗi, giữ bước và lựa chọn, thử lại được', async () => {
    const completeOnboarding = vi
      .fn<AuthContextValue['completeOnboarding']>()
      .mockRejectedValueOnce(new Error('Không thể lưu cài đặt. Mất kết nối máy chủ.'))
      .mockResolvedValueOnce(undefined)
    const auth = createFakeAuth({ completeOnboarding })
    renderOnboardingWithAuth(auth)
    goToStep4()

    const finishButton = screen.getByRole('button', { name: /Hoàn tất & Khám phá/ })
    fireEvent.click(finishButton)

    // Thông báo lỗi bằng text, role=alert
    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Không thể lưu cài đặt. Mất kết nối máy chủ.')

    // Focus chuyển tới thông báo lỗi
    await waitFor(() => expect(document.activeElement).toBe(alert))

    // Vẫn ở bước hiện tại (bước 4)
    expect(
      screen.getByRole('heading', { level: 1, name: /Thông báo & hoàn tất/i }),
    ).toBeInTheDocument()

    // Lựa chọn của user không bị thay đổi
    expect(screen.getByRole('checkbox', { name: 'Nhắc lịch sự kiện' })).toBeChecked()
    expect(
      screen.getByRole('checkbox', { name: 'Đồng bộ lịch MS Teams/Outlook (mock)' }),
    ).not.toBeChecked()

    // Nút được enable lại → cho phép thử lại
    await waitFor(() => expect(finishButton).toBeEnabled())
    fireEvent.click(finishButton)
    await waitFor(() => expect(completeOnboarding).toHaveBeenCalledTimes(2))
  })
})

describe('completeOnboarding khi không có session', () => {
  it('reject bằng lỗi rõ ràng và KHÔNG tự đăng nhập user', async () => {
    function Probe() {
      const { completeOnboarding, isAuthenticated } = useAuth()
      const [error, setError] = useState('')
      return (
        <div>
          <span data-testid="authed">{String(isAuthenticated)}</span>
          <button
            type="button"
            onClick={() => {
              void completeOnboarding(SAMPLE_ONBOARDING).catch((e: unknown) => {
                setError(e instanceof Error ? e.message : 'lỗi không rõ')
              })
            }}
          >
            Gọi completeOnboarding
          </button>
          {error && <p role="alert">{error}</p>}
        </div>
      )
    }

    renderWithProviders(<Probe />, { route: '/', authed: false })

    expect(screen.getByTestId('authed')).toHaveTextContent('false')

    fireEvent.click(screen.getByRole('button', { name: 'Gọi completeOnboarding' }))

    const alert = await screen.findByRole('alert')
    expect(alert).toHaveTextContent('Không tìm thấy phiên đăng nhập')

    // Không session nào được tạo — không fail-open
    expect(screen.getByTestId('authed')).toHaveTextContent('false')
    expect(window.localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull()
  })
})
