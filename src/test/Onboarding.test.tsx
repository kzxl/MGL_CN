import { fireEvent, screen, waitFor } from '@testing-library/react'
import { afterEach, describe, expect, it } from 'vitest'

import { AppRoutes } from '@/app/router'
import { AUTH_STORAGE_KEY, clearSession, loadSession } from '@/features/auth/auth-storage'
import { renderWithProviders } from '@/test/utils'

afterEach(() => {
  clearSession()
})

function goToStep2() {
  fireEvent.click(screen.getByRole('button', { name: /Xác nhận & Tiếp tục/ }))
}

const INTEREST_NAMES = ['Cầu lông & Thể thao', 'Sách & Trà', 'Nhiếp ảnh & Truyền thông']

function selectInterests(names: string[]) {
  for (const name of names) {
    fireEvent.click(screen.getByRole('button', { name, pressed: false }))
  }
}

describe('OnboardingPage', () => {
  it('yêu cầu authentication: chưa đăng nhập → /login', () => {
    renderWithProviders(<AppRoutes />, { route: '/onboarding' })

    expect(
      screen.getByRole('heading', { level: 1, name: /Chào mừng bạn về với ngôi nhà chung/ }),
    ).toBeInTheDocument()
  })

  it('chưa đủ 3 sở thích → không qua bước 2, hiện lỗi text', () => {
    renderWithProviders(<AppRoutes />, { route: '/onboarding', authed: 'incomplete' })
    goToStep2()

    selectInterests(INTEREST_NAMES.slice(0, 2))
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Chọn ít nhất 3 sở thích')
    expect(
      screen.getByRole('heading', { level: 1, name: /Sở thích & thời gian sinh hoạt/ }),
    ).toBeInTheDocument()
  })

  it('chưa chọn khung giờ → không qua bước 2, hiện lỗi text', () => {
    renderWithProviders(<AppRoutes />, { route: '/onboarding', authed: 'incomplete' })
    goToStep2()

    selectInterests(INTEREST_NAMES)
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }))

    expect(screen.getByRole('alert')).toHaveTextContent('Chọn ít nhất một khung giờ')
    expect(
      screen.getByRole('heading', { level: 1, name: /Sở thích & thời gian sinh hoạt/ }),
    ).toBeInTheDocument()
  })

  it('đủ điều kiện → qua bước 3; quay lại giữ nguyên lựa chọn', () => {
    renderWithProviders(<AppRoutes />, { route: '/onboarding', authed: 'incomplete' })
    goToStep2()

    selectInterests(INTEREST_NAMES)
    fireEvent.click(screen.getByRole('button', { name: 'Sau giờ làm', pressed: false }))
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }))

    // Ở bước 3
    expect(screen.getByRole('heading', { level: 1, name: /Gợi ý cộng đồng/ })).toBeInTheDocument()

    // Quay lại — lựa chọn còn nguyên
    fireEvent.click(screen.getByRole('button', { name: 'Quay lại' }))
    for (const name of INTEREST_NAMES) {
      expect(screen.getByRole('button', { name, pressed: true })).toBeInTheDocument()
    }
    expect(screen.getByRole('button', { name: 'Sau giờ làm', pressed: true })).toBeInTheDocument()
    expect(screen.queryByRole('alert')).not.toBeInTheDocument()
  })

  it('hoàn tất → cập nhật session và điều hướng về /', async () => {
    renderWithProviders(<AppRoutes />, { route: '/onboarding', authed: 'incomplete' })
    goToStep2()

    selectInterests(INTEREST_NAMES)
    fireEvent.click(screen.getByRole('button', { name: 'Sau giờ làm', pressed: false }))
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }))

    // Bước 3 → tiếp tục (3 gợi ý đều có nút "Tham gia" — lấy cái đầu)
    fireEvent.click(screen.getAllByRole('button', { name: 'Tham gia' })[0])
    fireEvent.click(screen.getByRole('button', { name: 'Tiếp tục' }))

    // Bước 4 → hoàn tất
    expect(
      screen.getByRole('heading', { level: 1, name: /Thông báo & hoàn tất/i }),
    ).toBeInTheDocument()
    fireEvent.click(screen.getByRole('button', { name: /Hoàn tất & Khám phá Mỹ Lan Connect/ }))

    // Về trang chủ
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /Chào buổi (sáng|chiều|tối), Minh Anh/,
      }),
    ).toBeInTheDocument()

    // Session được cập nhật
    expect(window.localStorage.getItem(AUTH_STORAGE_KEY)).not.toBeNull()
    expect(loadSession()?.user.completedOnboarding).toBe(true)

    // Toàn bộ onboardingData được lưu đúng
    await waitFor(() => {
      const data = loadSession()?.user.onboardingData
      expect(data).toBeDefined()
      expect(data?.interests).toEqual(INTEREST_NAMES)
      expect(data?.timeSlots).toEqual(['Sau giờ làm'])
      expect(data?.communitySuggestions).toEqual(['club-sach-tra'])
      expect(data?.notifications).toEqual({
        eventReminders: true,
        clubUpdates: true,
        appreciationFromColleagues: true,
        syncTeamsCalendar: false,
      })
    })
  })

  it('"Bỏ qua thiết lập" vẫn lưu một OnboardingData hợp lệ với lựa chọn hiện tại', async () => {
    renderWithProviders(<AppRoutes />, { route: '/onboarding', authed: 'incomplete' })

    fireEvent.click(screen.getByRole('button', { name: /Bỏ qua thiết lập/ }))

    // Về trang chủ
    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /Chào buổi (sáng|chiều|tối), Minh Anh/,
      }),
    ).toBeInTheDocument()

    // Session có onboardingData hợp lệ (default ở bước 1)
    await waitFor(() => {
      const data = loadSession()?.user.onboardingData
      expect(data).toBeDefined()
      expect(data?.interests).toEqual([])
      expect(data?.timeSlots).toEqual([])
      expect(data?.communitySuggestions).toEqual([])
      expect(data?.notifications.eventReminders).toBe(true)
      expect(data?.notifications.syncTeamsCalendar).toBe(false)
    })
  })

  it('authenticated đã onboarding mở /onboarding → chuyển về / (không loop)', async () => {
    renderWithProviders(<AppRoutes />, { route: '/onboarding', authed: true })

    expect(
      await screen.findByRole('heading', {
        level: 1,
        name: /Chào buổi (sáng|chiều|tối), Minh Anh/,
      }),
    ).toBeInTheDocument()
  })
})
