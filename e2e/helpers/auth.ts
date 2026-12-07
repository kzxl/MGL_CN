import { expect, type Page } from '@playwright/test'

export const EMPLOYEE_ID = 'ML-2022-084'
export const HR_ID = 'ML-HR-001'

const AUTH_STORAGE_KEY = 'mylan-connect:auth:v1'
const API_TOKEN_KEY = 'mylan-connect:api-token:v1'

interface MockLoginResponse {
  token: string
  user: {
    completedOnboarding: boolean
    [key: string]: unknown
  }
}

/**
 * Đăng nhập E2E bằng mock-login (chỉ bật trong NODE_ENV=test).
 * Sau đó ghi session/token vào localStorage đúng định dạng app đang dùng.
 */
export async function signInAs(
  page: Page,
  employeeId: string,
  options: { completeOnboarding?: boolean } = {},
) {
  const completeOnboarding = options.completeOnboarding ?? true

  await page.goto('/login')
  const response = await page.request.post('/api/auth/mock-login', {
    data: { employeeId },
  })
  if (!response.ok()) {
    throw new Error(
      `Mock login thất bại cho ${employeeId}: HTTP ${response.status()} ${await response.text()}`,
    )
  }

  const { token, user } = (await response.json()) as MockLoginResponse
  await page.evaluate(
    ({ authKey, tokenKey, authToken, authUser }) => {
      localStorage.setItem(
        authKey,
        JSON.stringify({
          user: authUser,
          authenticatedAt: new Date().toISOString(),
        }),
      )
      localStorage.setItem(tokenKey, authToken)
    },
    {
      authKey: AUTH_STORAGE_KEY,
      tokenKey: API_TOKEN_KEY,
      authToken: token,
      authUser: user,
    },
  )

  await page.goto('/')
  if (!user.completedOnboarding) {
    await page.waitForURL((url) => url.pathname === '/onboarding')
    if (!completeOnboarding) return
    await page.getByRole('button', { name: 'Bỏ qua thiết lập' }).click()
  }

  // Kiểm tra trực tiếp qua API để tránh race với redirect guard MHC trên UI.
  const mhcResponse = await page.request.get('/api/mhc/me', {
    headers: { Authorization: `Bearer ${token}` },
  })
  const mhcBody = mhcResponse.ok()
    ? ((await mhcResponse.json()) as { data?: { requiredSelection?: boolean } })
    : undefined
  if (mhcBody?.data?.requiredSelection) {
    await page.goto('/mhc/select-club')
    await completeMhcClubSelection(page)
    await page.goto('/')
  }

  await expect(page.getByRole('heading', { level: 1, name: /Chào/ })).toBeVisible()
}

export async function completeMhcClubSelection(page: Page) {
  await page.waitForURL((url) => url.pathname === '/mhc/select-club')
  await page.getByRole('radio').first().check({ force: true })
  await page.getByRole('button', { name: /Xác nhận CLB rèn luyện/ }).click()
  await page.waitForURL((url) => url.pathname === '/mhc')
}
