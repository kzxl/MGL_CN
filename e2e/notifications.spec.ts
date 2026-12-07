import { expect, test } from '@playwright/test'

import { signInAs } from './helpers/auth'

test('thông báo mở panel bên phải, lọc và đọc tất cả', async ({ page }, testInfo) => {
  await signInAs(page, 'MLG00060')

  const desktopHeader = page.locator('header[aria-label="Thanh công cụ desktop"]')
  await desktopHeader.getByRole('button', { name: /Thông báo/ }).click()

  const dialog = page.getByRole('dialog', { name: 'Thông báo' })
  await expect(dialog).toBeVisible()
  await expect(dialog.getByText(/thông báo chưa đọc/)).toBeVisible()

  const box = await dialog.boundingBox()
  expect(box).not.toBeNull()
  expect(box?.width).toBeLessThanOrEqual(420)
  expect(Math.round((box?.x ?? 0) + (box?.width ?? 0))).toBe(page.viewportSize()?.width)
  await page.screenshot({ path: testInfo.outputPath('notification-panel-all.png') })

  await dialog.getByRole('button', { name: 'Sự kiện' }).click()
  await expect(dialog.getByText(/Nhắc nhở E2E: sự kiện sắp diễn ra/)).toBeVisible()
  await page.screenshot({ path: testInfo.outputPath('notification-panel.png') })

  await dialog.getByRole('button', { name: /Đọc tất cả/ }).click()
  await expect(dialog.getByText('Bạn đã đọc hết thông báo')).toBeVisible()
  await dialog.getByRole('button', { name: 'Đóng thông báo' }).click()
  await expect(dialog).toHaveCount(0)
  await expect(desktopHeader.getByRole('button', { name: 'Thông báo' })).toHaveAccessibleName(
    'Thông báo',
  )

  await page
    .getByRole('navigation', { name: 'Các mục chính' })
    .getByRole('link', { name: 'Thông báo' })
    .click()
  await expect(page.getByRole('dialog', { name: 'Thông báo' })).toBeVisible()
  await page.keyboard.press('Escape')

  await page.setViewportSize({ width: 390, height: 844 })
  const mobileHeader = page.locator('header[aria-label="Thanh công cụ mobile"]')
  await mobileHeader.getByRole('button', { name: 'Thông báo' }).click()
  const mobileDialog = page.getByRole('dialog', { name: 'Thông báo' })
  await expect(mobileDialog).toBeVisible()
  expect((await mobileDialog.boundingBox())?.width).toBe(390)
  await page.screenshot({ path: testInfo.outputPath('notification-panel-mobile.png') })
})
