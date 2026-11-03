import { expect, test } from '@playwright/test'

import { completeMhcClubSelection, EMPLOYEE_ID, HR_ID, signInAs } from './helpers/auth'

test.describe.configure({ mode: 'serial' })

const EVENT_TITLE = `E2E Liên vai trò ${Date.now()}`

let eventId = ''
let ticketId = ''
let ticketCode = ''

function dateTimeLocal(date: Date) {
  const pad = (value: number) => String(value).padStart(2, '0')
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours(),
  )}:${pad(date.getMinutes())}`
}

test('1. Employee đăng nhập lần đầu và hoàn tất onboarding', async ({ page }) => {
  await signInAs(page, EMPLOYEE_ID, { completeOnboarding: false })

  await expect(page).toHaveURL(/\/onboarding$/)
  await expect(page.getByRole('heading', { name: /Chào mừng bạn/ })).toBeVisible()

  await page.getByRole('button', { name: 'Bỏ qua thiết lập' }).click()
  await expect(page.getByRole('heading', { name: 'Chọn CLB rèn luyện của bạn' })).toBeVisible()
  await completeMhcClubSelection(page)

  await page.goto('/')
  await expect(page).toHaveURL(/\/$/)
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Chào')
})

test('2. HR tạo sự kiện mới trong giao diện nhân viên', async ({ page }) => {
  await signInAs(page, HR_ID)
  await page.goto('/events/new')
  await expect(page.getByRole('heading', { name: 'Tạo kế hoạch sự kiện' })).toBeVisible()

  const start = new Date()
  start.setDate(start.getDate() + 10)
  start.setHours(9, 0, 0, 0)
  const end = new Date(start)
  end.setHours(11, 0, 0, 0)

  await page.getByLabel('Tên sự kiện').fill(EVENT_TITLE)
  await page.getByLabel('Sức chứa').fill('30')
  await page.getByLabel('Bắt đầu').fill(dateTimeLocal(start))
  await page.getByLabel('Kết thúc').fill(dateTimeLocal(end))
  await page.getByLabel('Địa điểm').fill('Hội trường E2E Mỹ Lan')
  await page
    .getByLabel('Mô tả sự kiện')
    .fill('Sự kiện kiểm thử xuyên suốt vòng đời Employee và HR Admin.')
  await page.getByRole('button', { name: 'Xuất bản sự kiện' }).click()

  await expect(page.getByRole('heading', { name: 'Đã xuất bản sự kiện' })).toBeVisible()
  await page.getByRole('link', { name: 'Xem danh sách sự kiện' }).click()
  await page.getByLabel('Tìm kiếm sự kiện').fill(EVENT_TITLE)

  const eventLink = page.getByRole('link', { name: EVENT_TITLE }).first()
  await expect(eventLink).toBeVisible()
  await eventLink.click()
  await expect(page).toHaveURL(/\/events\/[^/]+$/)
  eventId = page.url().split('/').pop() ?? ''
  await expect(page.getByRole('heading', { level: 1, name: EVENT_TITLE })).toBeVisible()
})

test('3. Employee đăng ký sự kiện và nhận vé điện tử', async ({ page }) => {
  await signInAs(page, EMPLOYEE_ID)
  await page.goto(`/events/${eventId}`)
  await expect(page.getByRole('heading', { level: 1, name: EVENT_TITLE })).toBeVisible()

  await page.getByRole('button', { name: 'Đăng ký tham gia' }).first().click()
  const dialog = page.getByRole('dialog')
  await expect(dialog.getByRole('heading', { name: 'Xác nhận đăng ký tham dự' })).toBeVisible()
  await dialog.getByRole('checkbox', { name: /Xác nhận thông tin/ }).check()
  await dialog.getByRole('checkbox', { name: /Đồng ý nội quy/ }).check()
  await dialog.getByRole('button', { name: 'Xác nhận đăng ký tham dự' }).click()

  await expect(page.getByTestId('registration-success')).toBeVisible()
  const code = page.getByText('Mã số tham dự', { exact: true }).locator('..').locator('span').nth(1)
  ticketCode = (await code.textContent())?.trim() ?? ''
  expect(ticketCode).toMatch(/^[A-F0-9]{12}$/)

  await page.getByRole('button', { name: 'Xem vé của tôi' }).click()
  await expect(page).toHaveURL(/\/my-tickets\/[^/]+$/)
  ticketId = page.url().split('/').pop() ?? ''
  await expect(page.getByText(ticketCode, { exact: true }).first()).toBeVisible()
})

test('4. HR check-in vé của Employee và mở khu quản trị', async ({ page }) => {
  await signInAs(page, HR_ID)
  await page.goto('/admin/checkin')
  await expect(page.getByRole('heading', { name: 'Check-in sự kiện' })).toBeVisible()

  await page.getByLabel('Mã vé QR').fill(ticketCode)
  await page.getByRole('button', { name: 'Xác nhận check-in' }).click()

  await expect(page.getByRole('heading', { name: /Chào mừng Nguyễn Minh Anh/ })).toBeVisible()
  await expect(page.getByText(EVENT_TITLE).first()).toBeVisible()

  await page.goto('/admin')
  await expect(page.getByRole('heading', { name: /Tổng quan Văn hóa/ })).toBeVisible()
})

test('5. Employee thấy vé đã được HR check-in', async ({ page }) => {
  await signInAs(page, EMPLOYEE_ID)
  await page.goto(`/my-tickets/${ticketId}`)

  await expect(page.getByRole('heading', { level: 1, name: EVENT_TITLE })).toBeVisible()
  await expect(page.getByText(/Đã check-in/i).first()).toBeVisible()
  await expect(page.getByText(ticketCode, { exact: true }).first()).toBeVisible()
})

test('6. Employee xem thống kê CLB ở chế độ chỉ đọc, HR thấy nút tạo giải', async ({ page }) => {
  await signInAs(page, EMPLOYEE_ID)
  await page.goto('/club-stats')
  await expect(page.getByRole('heading', { name: 'Thống kê hoạt động CLB' })).toBeVisible()
  await expect(page.getByText('Chỉ xem', { exact: true })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Tạo Hội thao' })).toHaveCount(0)
  await expect(page.getByRole('link', { name: 'Tạo Trò chơi nhân gian' })).toHaveCount(0)

  await signInAs(page, HR_ID)
  await page.goto('/club-stats')
  await expect(page.getByRole('link', { name: 'Tạo Hội thao' })).toBeVisible()
  await expect(page.getByRole('link', { name: 'Tạo Trò chơi nhân gian' })).toBeVisible()
})

test('7. Employee bị chặn khỏi khu quản trị, HR vào được', async ({ page }) => {
  await signInAs(page, EMPLOYEE_ID)
  await page.goto('/admin')
  await expect(page.getByRole('heading', { name: 'Không có quyền truy cập' })).toBeVisible()

  await signInAs(page, HR_ID)
  await page.goto('/admin')
  await expect(page.getByRole('heading', { name: /Tổng quan Văn hóa/ })).toBeVisible()
})
