import { expect, test } from '@playwright/test'

import { signInAs } from './helpers/auth'

const PNG = Buffer.from(
  'iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAusB9Wl2ZgAAAABJRU5ErkJggg==',
  'base64',
)

test('quản trị sự kiện và giải đấu: ảnh bìa, sửa và xóa', async ({ page }) => {
  await signInAs(page, 'MLG-E2E-ADMIN')

  const eventTitle = `Sự kiện CRUD E2E ${Date.now()}`
  const eventTitleUpdated = `${eventTitle} đã sửa`
  await page.goto('/admin/events/new')
  await page.getByLabel('Tên sự kiện').fill(eventTitle)
  await page.getByLabel('Thời gian bắt đầu').fill('2027-05-20T08:00')
  await page.getByLabel('Thời gian kết thúc').fill('2027-05-20T10:00')
  await page.getByLabel('Địa điểm').fill('Hội trường kiểm thử E2E')
  await page.getByLabel('Sức chứa').fill('50')
  await page
    .getByLabel('Mô tả sự kiện')
    .fill('Sự kiện kiểm thử ảnh bìa, chỉnh sửa và xóa trên giao diện quản trị.')
  await page.getByLabel('Chọn ảnh bìa sự kiện').setInputFiles({
    name: 'event-cover.png',
    mimeType: 'image/png',
    buffer: PNG,
  })
  await expect(page.getByAltText('Xem trước ảnh bìa sự kiện')).toBeVisible()
  await page.getByRole('button', { name: 'Xuất bản sự kiện' }).click()
  await expect(page.getByRole('heading', { name: 'Đã xuất bản sự kiện' })).toBeVisible()

  await page.goto('/admin/events')
  await page
    .getByRole('row')
    .filter({ hasText: eventTitle })
    .getByRole('link', { name: 'Chỉnh sửa' })
    .click()
  await expect(page.getByRole('heading', { name: 'Chỉnh sửa sự kiện' })).toBeVisible()
  await expect(page.getByAltText('Xem trước ảnh bìa sự kiện')).toBeVisible()
  await page.getByLabel('Tên sự kiện').fill(eventTitleUpdated)
  await page.getByRole('button', { name: 'Xuất bản sự kiện' }).click()
  await expect(page.getByRole('heading', { name: 'Đã xuất bản sự kiện' })).toBeVisible()

  await page.goto('/admin/events')
  await page
    .getByRole('row')
    .filter({ hasText: eventTitleUpdated })
    .getByRole('link', { name: 'Chỉnh sửa' })
    .click()
  await page.getByRole('button', { name: 'Xóa sự kiện' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Xóa sự kiện' }).click()
  await expect(page).toHaveURL(/\/admin\/events$/)
  await expect(page.getByText(eventTitleUpdated)).toHaveCount(0)

  const tournamentName = `Giải CRUD E2E ${Date.now()}`
  const tournamentNameUpdated = `${tournamentName} đã sửa`
  await page.goto('/tournaments/new')
  await page.getByLabel('Tên giải').fill(tournamentName)
  await page.getByLabel('Mô tả / điều lệ').fill('Giải đấu kiểm thử tạo ảnh bìa, chỉnh sửa và xóa.')
  await page.getByLabel('Địa điểm').fill('Sân kiểm thử E2E')
  await page.getByLabel('Hạn đăng ký').fill('2027-06-01T08:00')
  await page.getByLabel('Bắt đầu giải').fill('2027-06-02T08:00')
  await page.getByLabel('Kết thúc dự kiến').fill('2027-06-03T17:00')
  await page.getByLabel('Tên môn').first().fill('Cầu lông E2E')
  await page.getByLabel('Chọn ảnh bìa giải đấu').setInputFiles({
    name: 'tournament-cover.png',
    mimeType: 'image/png',
    buffer: PNG,
  })
  await expect(page.getByAltText('Xem trước ảnh bìa giải đấu')).toBeVisible()
  await page.getByRole('button', { name: 'Tạo giải đấu' }).click()
  await expect(page.getByRole('heading', { level: 1, name: tournamentName })).toBeVisible()
  await expect(page.getByAltText(`Ảnh bìa ${tournamentName}`)).toBeVisible()

  await page.getByRole('link', { name: 'Sửa giải' }).click()
  await expect(page.getByRole('heading', { name: 'Chỉnh sửa giải đấu' })).toBeVisible()
  await page.getByLabel('Tên giải').fill(tournamentNameUpdated)
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click()
  await expect(page.getByRole('heading', { level: 1, name: tournamentNameUpdated })).toBeVisible()

  await page.getByRole('link', { name: 'Sửa giải' }).click()
  await page.getByRole('button', { name: 'Xóa giải đấu' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Xóa giải đấu' }).click()
  await expect(page).toHaveURL(/\/tournaments$/)
  await expect(page.getByText(tournamentNameUpdated)).toHaveCount(0)

  await page.goto('/admin/approvals')
  const approvalCard = page
    .getByRole('heading', { name: 'CLB Cờ vua & Tư duy chiến thuật' })
    .locator('xpath=ancestor::div[contains(@class,"rounded-lg")][1]')
  await approvalCard.getByRole('button', { name: 'Duyệt' }).click()
  await page.getByRole('button', { name: 'Đã duyệt' }).click()
  const createdClubLink = page.getByRole('link', { name: 'Xem CLB đã tạo' })
  await expect(createdClubLink).toBeVisible()
  await createdClubLink.click()
  const clubId = page.url().split('/').pop()
  expect(clubId).toBeTruthy()
  const clubName = `CLB Cờ vua E2E ${Date.now()}`
  await page.goto(`/admin/clubs/${clubId}/edit`)
  await page.getByLabel('Tên câu lạc bộ').fill(clubName)
  await page.getByLabel('Chọn ảnh bìa câu lạc bộ').setInputFiles({
    name: 'club-cover.png',
    mimeType: 'image/png',
    buffer: PNG,
  })
  await expect(page.getByAltText('Xem trước ảnh bìa câu lạc bộ')).toBeVisible()
  await page.getByLabel('Chọn logo câu lạc bộ').setInputFiles({
    name: 'club-logo.png',
    mimeType: 'image/png',
    buffer: PNG,
  })
  await expect(page.getByAltText('Xem trước logo câu lạc bộ')).toBeVisible()
  await page.getByRole('button', { name: 'Lưu thay đổi' }).click()
  await expect(page).toHaveURL(/\/admin\/clubs$/)
  await expect(page.getByText(clubName)).toBeVisible()

  await page.goto(`/admin/clubs/${clubId}/edit`)
  await page.getByRole('button', { name: 'Xóa câu lạc bộ' }).click()
  await page.getByRole('dialog').getByRole('button', { name: 'Xóa câu lạc bộ' }).click()
  await expect(page).toHaveURL(/\/admin\/clubs$/)
  await expect(page.getByText(clubName)).toHaveCount(0)
})
