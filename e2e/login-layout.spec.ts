import { expect, test } from '@playwright/test'

const viewports = [
  { width: 1366, height: 650 },
  { width: 1366, height: 768 },
  { width: 390, height: 844 },
]

test('trang đăng nhập không tràn dọc và footer hỗ trợ luôn hiển thị', async ({ page }) => {
  for (const viewport of viewports) {
    await page.setViewportSize(viewport)
    await page.goto('/login')
    await expect(
      page.getByRole('heading', { name: 'Chào mừng bạn về với ngôi nhà chung' }),
    ).toBeVisible()
    await expect(page.getByLabel('Ghi nhớ mật khẩu')).toBeVisible()
    await expect(page.getByText('Ext: 8888')).toHaveCount(0)

    const footer = page.locator('footer[aria-label="Thông tin bảo mật và hỗ trợ truy cập"]')
    await expect(footer).toBeVisible()
    await expect(footer).toContainText('ISO/IEC 27001:2022')
    await expect(footer).toContainText('Cần trợ giúp truy cập?')
    await expect(footer).toContainText('mlg.it@mylangroup.com')
    await expect(footer).not.toContainText('8888')
    await expect(footer).not.toContainText('helpdesk@mylan.vn')

    const layout = await page.evaluate(() => {
      const card = document.querySelector('.max-h-\\[calc\\(100dvh-9rem\\)\\]')
      const footerElement = document.querySelector(
        'footer[aria-label="Thông tin bảo mật và hỗ trợ truy cập"]',
      )
      const footerRect = footerElement?.getBoundingClientRect()
      return {
        viewportHeight: window.innerHeight,
        documentHeight: document.documentElement.scrollHeight,
        cardScrollHeight: card?.scrollHeight ?? null,
        cardClientHeight: card?.clientHeight ?? null,
        footerBottom: footerRect?.bottom ?? null,
      }
    })

    expect(layout.documentHeight).toBeLessThanOrEqual(layout.viewportHeight + 1)
    expect(layout.footerBottom).not.toBeNull()
    expect(layout.footerBottom ?? Infinity).toBeLessThanOrEqual(layout.viewportHeight)
    if (layout.cardScrollHeight !== null && layout.cardClientHeight !== null)
      expect(layout.cardScrollHeight).toBeLessThanOrEqual(layout.cardClientHeight)
  }
})
