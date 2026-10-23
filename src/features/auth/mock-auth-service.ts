import type { AuthSession, AuthUser } from '@/features/auth/auth-types'

/** Nhân viên mock duy nhất của Milestone 2. Dữ liệu năm 2026. */
export const MOCK_EMPLOYEE: AuthUser = {
  id: 'user-ml-2022-084',
  employeeId: 'ML-2022-084',
  fullName: 'Nguyễn Minh Anh',
  email: 'minhanh@mylan.vn',
  department: 'Ban Chuyển đổi số & Truyền thông nội bộ',
  jobTitle: 'Product Designer',
  site: 'KCN Long Đức, Trà Vinh',
  roles: ['EMPLOYEE'],
  completedOnboarding: false,
}

/** OTP mock hợp lệ — chỉ môi trường mô phỏng, không gửi SMS thật. */
export const MOCK_VALID_OTP = '202626'

function delay(ms: number): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, ms)
  })
}

/** Giả lập độ trễ mạng nội bộ 500–800ms. */
async function simulateNetwork(): Promise<void> {
  await delay(500 + Math.random() * 300)
}

export function createMockSession(completedOnboarding = false): AuthSession {
  return {
    user: { ...MOCK_EMPLOYEE, completedOnboarding },
    authenticatedAt: new Date().toISOString(),
  }
}

/** Giả lập SSO Microsoft 365. */
export async function loginWithMicrosoftMock(): Promise<AuthSession> {
  await simulateNetwork()
  return createMockSession(false)
}

/** Giả lập gửi OTP — chỉ chấp nhận mã nhân viên của mock employee. */
export async function requestOtp(employeeId: string): Promise<void> {
  await simulateNetwork()
  if (employeeId.trim().toUpperCase() !== MOCK_EMPLOYEE.employeeId) {
    throw new Error('Không tìm thấy mã nhân viên trong hệ thống. Vui lòng kiểm tra lại.')
  }
}

/** Giả lập xác thực OTP. */
export async function verifyOtp(employeeId: string, otp: string): Promise<AuthSession> {
  await simulateNetwork()
  if (employeeId.trim().toUpperCase() !== MOCK_EMPLOYEE.employeeId) {
    throw new Error('Phiên OTP không hợp lệ. Vui lòng gửi lại mã.')
  }
  if (otp !== MOCK_VALID_OTP) {
    throw new Error('Mã OTP không đúng hoặc đã hết hạn. Vui lòng thử lại.')
  }
  return createMockSession(false)
}
