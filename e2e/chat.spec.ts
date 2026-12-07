import { expect, test } from '@playwright/test'

import { signInAs } from './helpers/auth'

const CHAT_EMPLOYEE_ID = 'MLG00060'

test('MLG Chat: CTA, tải ứng dụng và iframe hiển thị đúng cấu hình', async ({ page }) => {
  await signInAs(page, CHAT_EMPLOYEE_ID)
  await page.goto('/chat', { waitUntil: 'domcontentloaded' })

  await expect(
    page.getByRole('heading', { level: 1, name: 'Trò chuyện nội bộ Mỹ Lan' }),
  ).toBeVisible()
  await expect(page.getByRole('link', { name: /Mở Web Chat/ }).first()).toHaveAttribute(
    'href',
    'https://192.168.10.7/sso',
  )
  await expect(page.getByRole('link', { name: /Tải ứng dụng máy tính/ })).toHaveAttribute(
    'href',
    'https://192.168.10.7/download/MLG_Chat_Setup.exe',
  )
  await expect(page.locator('iframe[title="MLG Chat"]')).toHaveAttribute(
    'src',
    'https://192.168.10.7',
  )
  await page.getByRole('button', { name: 'Toàn màn hình' }).click()
  await expect(page.getByRole('button', { name: 'Thoát toàn màn hình' })).toBeVisible()
  await page.getByRole('button', { name: 'Thoát toàn màn hình' }).click()
  await expect(page.getByRole('button', { name: 'Toàn màn hình' })).toBeVisible()

  await expect(page.getByRole('link', { name: 'MLG Chat' })).toHaveCount(0)
  await expect(page.getByRole('button', { name: 'MLG Chat' })).toHaveCount(0)
})
