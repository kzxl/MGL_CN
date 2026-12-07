import { expect, test } from '@playwright/test'

import { signInAs } from './helpers/auth'

/** Tài khoản seed đã onboarding, tách khỏi ML-2022-084 để không ảnh hưởng test vòng đời. */
const COMMUNITY_EMPLOYEE_ID = 'MLG00060'

test('cộng đồng: đăng bài, mở xác nhận xóa và đi tới form gửi lời cảm ơn', async ({ page }) => {
  await signInAs(page, COMMUNITY_EMPLOYEE_ID)
  await page.goto('/community')
  await expect(page.getByRole('heading', { level: 1, name: 'Cộng đồng & Kỷ niệm' })).toBeVisible()

  await page.getByRole('button', { name: 'Đăng bài viết' }).click()
  const content = `Bài viết E2E cần xóa ${Date.now()}`
  await page.getByLabel('Tạo bài viết mới').fill(content)
  await page.getByRole('button', { name: 'Đăng bài', exact: true }).click()

  await expect(page.getByLabel('Tạo bài viết mới')).toHaveCount(0)
  const article = page.getByRole('article').filter({ hasText: content })
  await expect(article).toBeVisible()

  await article.getByRole('button', { name: /Sửa bài viết của/ }).click()
  const editedContent = `${content} — đã cập nhật`
  await page.getByLabel('Chỉnh sửa bài viết').fill(editedContent)
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click()
  await expect(page.getByText('Đã cập nhật bài viết.')).toBeVisible()
  await expect(page.getByLabel('Chỉnh sửa bài viết')).toHaveCount(0)

  const editedArticle = page.getByRole('article').filter({ hasText: editedContent })
  await expect(editedArticle).toBeVisible()
  await editedArticle.getByRole('button', { name: /Xóa bài viết của/ }).click()
  await expect(page.getByRole('heading', { name: 'Xóa bài viết?' })).toBeVisible()
  await page.getByRole('button', { name: 'Xóa bài viết', exact: true }).click()
  await expect(page.getByText('Đã xóa bài viết.')).toBeVisible()
  await expect(editedArticle).toHaveCount(0)

  await page.getByRole('link', { name: 'Gửi lời cảm ơn' }).click()
  await expect(page).toHaveURL(/\/profile#appreciations$/)
  await expect(page.getByRole('heading', { name: /Bức tường Tri ân/ })).toBeVisible()
})
