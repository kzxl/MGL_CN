import { defineConfig, devices } from '@playwright/test'

const WEB_PORT = 5181
const API_PORT = 8799
const WEB_URL = `http://127.0.0.1:${WEB_PORT}`
const API_URL = `http://127.0.0.1:${API_PORT}`
const E2E_JWT_SECRET = 'e2e-only-jwt-secret-with-at-least-32-characters'

export default defineConfig({
  testDir: './e2e',
  fullyParallel: false,
  forbidOnly: Boolean(process.env.CI),
  retries: 0,
  workers: 1,
  timeout: 60_000,
  expect: { timeout: 10_000 },
  reporter: [['list'], ['html', { open: 'never' }]],
  use: {
    baseURL: WEB_URL,
    locale: 'vi-VN',
    timezoneId: 'Asia/Ho_Chi_Minh',
    trace: 'retain-on-failure',
    screenshot: 'only-on-failure',
    video: 'retain-on-failure',
  },
  projects: [
    {
      name: 'chromium',
      use: { ...devices['Desktop Chrome'] },
    },
  ],
  webServer: [
    {
      command: 'npx tsx scripts/e2e-api.ts',
      url: `${API_URL}/api/health`,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        NODE_ENV: 'test',
        ALLOW_MOCK_LOGIN: 'true',
        E2E_API_PORT: String(API_PORT),
        E2E_DB_PATH: '.e2e/mylan-connect-e2e.sqlite',
        JWT_SECRET: process.env.JWT_SECRET ?? E2E_JWT_SECRET,
      },
    },
    {
      command: `npx vite --port ${WEB_PORT} --strictPort`,
      url: WEB_URL,
      reuseExistingServer: false,
      timeout: 120_000,
      env: {
        E2E_API_URL: API_URL,
        VITE_DATA_SOURCE: 'api',
        VITE_API_BASE_URL: '/api',
      },
    },
  ],
})
