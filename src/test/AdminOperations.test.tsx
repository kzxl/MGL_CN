import { screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { beforeEach, describe, expect, it } from 'vitest'

import { AppRoutes } from '@/app/router'
import { renderWithProviders } from '@/test/utils'

beforeEach(() => {
  localStorage.removeItem('mylan-connect:admin-approvals:v1')
  localStorage.removeItem('mylan-connect:admin-event-drafts:v1')
  localStorage.removeItem('mylan-connect:admin-settings:v1')
})

describe('Admin operations', () => {
  it.each([
    ['/admin/events', 'Quản lý sự kiện'],
    ['/admin/checkin', 'Check-in sự kiện'],
    ['/admin/mhc', 'Hội MHC'],
    ['/admin/clubs', 'Quản lý câu lạc bộ'],
    ['/admin/reports', 'Báo cáo & Phân tích'],
    ['/admin/members', 'Thành viên & Phân quyền'],
    ['/admin/settings', 'Cài đặt hệ thống'],
  ])('HR mở %s', async (route, heading) => {
    renderWithProviders(<AppRoutes />, { route, authed: 'admin' })
    expect(await screen.findByRole('heading', { level: 1, name: heading })).toBeInTheDocument()
    expect(screen.queryByText('Sẽ triển khai ở milestone sau')).not.toBeInTheDocument()
  })

  it('tạo và lưu bản nháp sự kiện', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AppRoutes />, { route: '/admin/events/new', authed: 'admin' })
    await user.type(await screen.findByLabelText('Tên sự kiện'), 'Ngày hội sáng tạo Mỹ Lan')
    await user.click(screen.getByRole('button', { name: 'Lưu bản nháp' }))
    expect(screen.getByRole('heading', { name: 'Đã lưu bản nháp' })).toBeInTheDocument()
    expect(localStorage.getItem('mylan-connect:admin-event-drafts:v1')).toContain(
      'Ngày hội sáng tạo Mỹ Lan',
    )
  })

  it('duyệt yêu cầu và chuyển sang nhóm đã duyệt', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AppRoutes />, { route: '/admin/approvals', authed: 'admin' })
    await screen.findByRole('heading', { level: 1, name: 'Phê duyệt yêu cầu' })
    await user.click(screen.getAllByRole('button', { name: 'Duyệt' })[0])
    await user.click(screen.getByRole('button', { name: 'Đã duyệt' }))
    expect(screen.getByText('CLB Cờ vua & Tư duy chiến thuật')).toBeInTheDocument()
  })

  it('lưu cấu hình quản trị', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AppRoutes />, { route: '/admin/settings', authed: 'admin' })
    await screen.findByRole('heading', { level: 1, name: 'Cài đặt hệ thống' })
    await user.click(screen.getByRole('switch', { name: 'Gửi email khi có yêu cầu mới' }))
    await user.click(screen.getByRole('button', { name: 'Lưu thay đổi' }))
    expect(screen.getByRole('status')).toHaveTextContent('Đã lưu cấu hình')
  })

  it('không còn công tắc hai người duyệt và thông tin đơn vị chưa lưu được', async () => {
    renderWithProviders(<AppRoutes />, { route: '/admin/settings', authed: 'admin' })
    await screen.findByRole('heading', { level: 1, name: 'Cài đặt hệ thống' })
    expect(
      screen.queryByRole('switch', { name: 'Yêu cầu hai quản trị viên cùng phê duyệt kinh phí' }),
    ).not.toBeInTheDocument()
    expect(screen.getByLabelText('Tên cổng nội bộ')).toBeDisabled()
    expect(screen.getByLabelText('Email hỗ trợ')).toBeDisabled()
    expect(screen.getByLabelText('Số máy lẻ hỗ trợ')).toBeDisabled()
    expect(screen.getByLabelText('Múi giờ')).toBeDisabled()
    expect(screen.getAllByText('Chưa hỗ trợ lưu trên máy chủ')).toHaveLength(3)
  })
})
