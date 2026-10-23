import { afterEach, describe, expect, it } from 'vitest'

import {
  AUTH_STORAGE_KEY,
  clearSession,
  loadSession,
  saveSession,
} from '@/features/auth/auth-storage'
import { createMockSession } from '@/features/auth/mock-auth-service'
import type { OnboardingData } from '@/features/auth/auth-types'

afterEach(() => {
  window.localStorage.clear()
})

const SAMPLE_ONBOARDING: OnboardingData = {
  interests: ['Sách & Trà', 'AI & Công nghệ', 'Chạy bộ EcoRun'],
  timeSlots: ['Sau giờ làm', 'Cuối tuần'],
  communitySuggestions: ['club-sach-tra'],
  notifications: {
    eventReminders: true,
    clubUpdates: false,
    appreciationFromColleagues: true,
    syncTeamsCalendar: false,
  },
}

describe('auth-storage', () => {
  it('load session hợp lệ đã được lưu', () => {
    const session = createMockSession(true)
    saveSession(session)

    const loaded = loadSession()
    expect(loaded).not.toBeNull()
    expect(loaded?.user.employeeId).toBe('ML-2022-084')
    expect(loaded?.user.completedOnboarding).toBe(true)
    expect(loaded?.user.roles).toEqual(['EMPLOYEE'])
  })

  it('bỏ qua JSON hỏng, không crash', () => {
    window.localStorage.setItem(AUTH_STORAGE_KEY, '{not-json!!!')

    expect(() => loadSession()).not.toThrow()
    expect(loadSession()).toBeNull()
    // Dữ liệu hỏng bị dọn luôn
    expect(window.localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull()
  })

  it('bỏ qua JSON đúng cú pháp nhưng sai schema', () => {
    window.localStorage.setItem(
      AUTH_STORAGE_KEY,
      JSON.stringify({ user: { fullName: 'Thiếu trường' } }),
    )

    expect(loadSession()).toBeNull()
    expect(window.localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull()
  })

  it('từ chối roles không hợp lệ', () => {
    const bad = createMockSession()
    const mutated = JSON.parse(JSON.stringify(bad)) as Record<string, unknown>
    const user = mutated['user'] as Record<string, unknown>
    user['roles'] = ['SUPER_ADMIN']

    window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(mutated))
    expect(loadSession()).toBeNull()
  })

  it('logout xóa session', () => {
    saveSession(createMockSession())
    expect(window.localStorage.getItem(AUTH_STORAGE_KEY)).not.toBeNull()

    clearSession()
    expect(window.localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull()
    expect(loadSession()).toBeNull()
  })

  it('loadSession sau khi lưu trả lại đúng onboardingData (mô phỏng reload)', () => {
    const session = createMockSession(true)
    session.user.onboardingData = SAMPLE_ONBOARDING
    saveSession(session)

    // loadSession đọc lại từ localStorage — tương đương sau reload trang
    const loaded = loadSession()
    expect(loaded?.user.onboardingData).toEqual(SAMPLE_ONBOARDING)
    expect(loaded?.user.onboardingData?.interests).toHaveLength(3)
    expect(loaded?.user.onboardingData?.notifications.syncTeamsCalendar).toBe(false)
  })

  it('session cũ chưa có onboardingData vẫn đọc được (backward compatibility)', () => {
    saveSession(createMockSession(true))

    const loaded = loadSession()
    expect(loaded).not.toBeNull()
    expect(loaded?.user.completedOnboarding).toBe(true)
    expect(loaded?.user.onboardingData).toBeUndefined()
  })

  it('onboardingData sai schema bị loại bỏ an toàn, không crash', () => {
    const mutated = JSON.parse(JSON.stringify(createMockSession(true))) as Record<string, unknown>
    const user = mutated['user'] as Record<string, unknown>
    user['onboardingData'] = {
      interests: 'không phải mảng',
      timeSlots: ['Sau giờ làm'],
      communitySuggestions: [],
      notifications: { eventReminders: 'yes' },
    }
    window.localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(mutated))

    expect(() => loadSession()).not.toThrow()
    expect(loadSession()).toBeNull()
    // Dữ liệu hỏng bị dọn luôn — không giữ session lỗi trong storage
    expect(window.localStorage.getItem(AUTH_STORAGE_KEY)).toBeNull()
  })
})
