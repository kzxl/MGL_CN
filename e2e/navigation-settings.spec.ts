import { expect, test } from '@playwright/test'

import { HR_ID, signInAs } from './helpers/auth'

test('HR bật MLG Chat trong quản lý danh mục rồi ẩn lại', async ({ page }) => {
  await signInAs(page, HR_ID)
  await page.goto('/admin/navigation')
  await expect(page.getByRole('heading', { level: 1, name: 'Quản lý danh mục' })).toBeVisible()

  const chatSwitch = page.getByRole('switch', { name: 'Hiển thị MLG Chat' })
  await expect(chatSwitch).toHaveAttribute('aria-checked', 'false')
  await chatSwitch.click()
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click()
  await expect(page.getByText('Đã lưu cấu hình danh mục')).toBeVisible()

  await page.goto('/')
  await expect(page.getByRole('link', { name: 'MLG Chat' })).toBeVisible()

  await page.goto('/admin/navigation')
  const enabledSwitch = page.getByRole('switch', { name: 'Hiển thị MLG Chat' })
  await expect(enabledSwitch).toHaveAttribute('aria-checked', 'true')
  await enabledSwitch.click()
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click()
  await expect(page.getByText('Đã lưu cấu hình danh mục')).toBeVisible()

  await page.goto('/')
  await expect(page.getByRole('link', { name: 'MLG Chat' })).toHaveCount(0)
})
