import { fireEvent, screen, waitFor, within } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'

import { AppRoutes } from '@/app/router'
import { MhcAttendanceDialog } from '@/features/admin/mhc/MhcAttendanceDialog'
import { updateMockMhcAttendance } from '@/features/admin/mhc/mhc-admin-service'
import { clearSession } from '@/features/auth/auth-storage'
import { clearClubMemberships } from '@/features/clubs'
import {
  loadMockAssignments,
  loadMockAttendance,
  resetMhcMockStorage,
  saveMockAssignments,
} from '@/features/mhc/mhc-mock-data'
import { mhcKeys } from '@/features/mhc/mhc-query'
import { renderWithProviders } from '@/test/utils'

beforeEach(() => {
  // Ghim thời điểm để lịch/upcoming và khoảng ngày mặc định của tab Vắng họp ổn định.
  vi.useFakeTimers({ toFake: ['Date'] })
  vi.setSystemTime(new Date('2026-10-28T03:00:00Z'))
})

afterEach(() => {
  vi.useRealTimers()
  resetMhcMockStorage()
  clearClubMemberships()
  clearSession()
})

describe('Hội MHC — nhân viên', () => {
  it('hiển thị CLB rèn luyện, lịch tập và hồ sơ sức khỏe cá nhân', async () => {
    renderWithProviders(<AppRoutes />, { route: '/mhc', authed: true })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Hội MHC của bạn' }),
    ).toBeInTheDocument()
    expect(screen.getAllByText(/CLB Cầu lông Chiến Binh/).length).toBeGreaterThan(0)
    expect(screen.getByRole('heading', { name: 'Lịch rèn luyện sắp tới' })).toBeInTheDocument()
    expect(screen.getByText('Mỡ máu nhẹ')).toBeInTheDocument()
    expect(screen.getByText('Điểm rèn luyện')).toBeInTheDocument()
    expect(screen.getAllByText(/Họp Hội MHC/).length).toBeGreaterThan(0)
    expect(screen.getByText('Đi bộ nhanh')).toBeInTheDocument()
    expect(screen.getByRole('heading', { name: 'Tập ngoài CLB' })).toBeInTheDocument()
  })

  it('ghi nhận buổi tập ngoài CLB và hiển thị ngay trong nhật ký', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AppRoutes />, { route: '/mhc', authed: true })
    await screen.findByRole('heading', { level: 1, name: 'Hội MHC của bạn' })

    await user.click(screen.getByRole('button', { name: 'Ghi nhận buổi tập' }))
    await user.clear(screen.getByLabelText('Thời lượng (phút)'))
    await user.type(screen.getByLabelText('Thời lượng (phút)'), '40')
    await user.type(screen.getByLabelText('Hoạt động'), 'Yoga tại nhà')
    await user.click(screen.getByRole('button', { name: 'Lưu buổi tập' }))

    expect(await screen.findByText('Yoga tại nhà')).toBeInTheDocument()
  })

  it('hội viên chưa chọn CLB bị chặn và hoàn tất được lựa chọn', async () => {
    saveMockAssignments(
      loadMockAssignments().map((assignment) =>
        assignment.memberId === 'mhc-employee'
          ? { ...assignment, endedAt: '2026-10-23T00:00:00+07:00' }
          : assignment,
      ),
    )
    const user = userEvent.setup()
    renderWithProviders(<AppRoutes />, { route: '/events', authed: true })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Chọn CLB rèn luyện của bạn' }),
    ).toBeInTheDocument()
    const ecoRun = screen.getByRole('radio', { name: /Eco Run Club/ })
    await user.click(ecoRun)
    await user.click(screen.getByRole('button', { name: /Xác nhận CLB rèn luyện/ }))

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Hội MHC của bạn' }),
    ).toBeInTheDocument()
    await waitFor(() => {
      expect(screen.getAllByText(/Mỹ Lan Eco Run Club/).length).toBeGreaterThan(0)
    })
  })
})

describe('Hội MHC — quản trị', () => {
  it('HR thường không thấy dữ liệu sức khỏe nhạy cảm', async () => {
    renderWithProviders(<AppRoutes />, { route: '/admin/mhc', authed: 'admin' })

    expect(await screen.findByRole('heading', { level: 1, name: 'Hội MHC' })).toBeInTheDocument()
    expect(await screen.findByText('Hàn Thanh Nhân')).toBeInTheDocument()
    expect(screen.getAllByText('Đã ẩn').length).toBeGreaterThan(0)
    expect(screen.queryByText('Viêm gan')).not.toBeInTheDocument()
  })

  it('quản lý MHC thấy lý do và mức rủi ro trong danh sách', async () => {
    renderWithProviders(<AppRoutes />, { route: '/admin/mhc', authed: 'mhc' })

    expect(await screen.findByText('Viêm gan')).toBeInTheDocument()
    expect(screen.getByText(/Rủi ro: Cao/)).toBeInTheDocument()
  })

  it('HR thường không thấy ô Lý do khi điểm danh buổi tập', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <MhcAttendanceDialog
        sessionId="session-cau-long-1022"
        sessionTitle="Buổi tập kiểm thử"
        open
        onOpenChange={() => {}}
      />,
      { authed: 'admin' },
    )
    const statusSelects = await screen.findAllByLabelText('Trạng thái')
    await user.selectOptions(statusSelects[0], 'ABSENT')
    expect(screen.queryByPlaceholderText('Bận công tác, khám bệnh…')).not.toBeInTheDocument()
  })

  it('quản lý MHC thấy ô Lý do khi điểm danh buổi tập', async () => {
    const user = userEvent.setup()
    renderWithProviders(
      <MhcAttendanceDialog
        sessionId="session-cau-long-1022"
        sessionTitle="Buổi tập kiểm thử"
        open
        onOpenChange={() => {}}
      />,
      { authed: 'mhc' },
    )
    const statusSelects = await screen.findAllByLabelText('Trạng thái')
    await user.selectOptions(statusSelects[0], 'ABSENT')
    expect(await screen.findByPlaceholderText('Bận công tác, khám bệnh…')).toBeInTheDocument()
  })

  it('cập nhật điểm danh mock không gửi reason sẽ giữ nguyên lý do cũ', () => {
    expect(loadMockAttendance().find((record) => record.id === 'attendance-2')?.reason).toBe(
      'Bận công tác',
    )
    updateMockMhcAttendance('attendance-2', { status: 'EXCUSED' })
    expect(loadMockAttendance().find((record) => record.id === 'attendance-2')).toMatchObject({
      status: 'EXCUSED',
      reason: 'Bận công tác',
    })
  })

  it('form thêm mới khóa trạng thái, form sửa vẫn đổi được trạng thái', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AppRoutes />, { route: '/admin/mhc', authed: 'mhc' })
    await screen.findByRole('heading', { level: 1, name: 'Hội MHC' })

    await user.click(screen.getByRole('button', { name: /Thêm mới/ }))
    expect(await screen.findByRole('heading', { name: 'Thêm hội viên MHC' })).toBeInTheDocument()
    expect(screen.getByLabelText('Trạng thái')).toBeDisabled()
    expect(screen.queryByText('Ngày ra hội')).not.toBeInTheDocument()

    await user.click(screen.getByRole('button', { name: 'Hủy' }))
    await user.click(screen.getAllByRole('button', { name: /^Sửa / })[0])
    expect(
      await screen.findByRole('heading', { name: 'Cập nhật hội viên MHC' }),
    ).toBeInTheDocument()
    const statusSelect = screen.getByLabelText('Trạng thái')
    expect(statusSelect).toBeEnabled()
    await user.selectOptions(statusSelect, 'LEFT')
    expect(await screen.findByText('Ngày ra hội')).toBeInTheDocument()
  })

  it('tab Vắng họp MHC gộp vắng họp Hội và không cho sửa ở tab này', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AppRoutes />, { route: '/admin/mhc', authed: 'mhc' })
    await screen.findByRole('heading', { level: 1, name: 'Hội MHC' })

    await user.click(screen.getByRole('tab', { name: 'Vắng họp MHC' }))
    await screen.findByRole('heading', { name: 'Vắng họp MHC' })
    fireEvent.change(screen.getByLabelText('Từ ngày'), { target: { value: '2026-09-01' } })
    fireEvent.change(screen.getByLabelText('Đến ngày'), { target: { value: '2026-09-30' } })

    expect(await screen.findByText('Họp Hội MHC tháng 9/2026')).toBeInTheDocument()
    const meetingRow = screen.getByText('Họp Hội MHC tháng 9/2026').closest('tr')
    expect(meetingRow).not.toBeNull()
    expect(within(meetingRow as HTMLElement).getByText('Họp Hội MHC')).toBeInTheDocument()
    expect(
      within(meetingRow as HTMLElement).queryByRole('button', { name: /Sửa/ }),
    ).not.toBeInTheDocument()
  })

  it('mở được các tab Vắng họp, Lịch rèn luyện và Biểu đồ thống kê', async () => {
    const user = userEvent.setup()
    renderWithProviders(<AppRoutes />, { route: '/admin/mhc', authed: 'mhc' })
    await screen.findByRole('heading', { level: 1, name: 'Hội MHC' })

    await user.click(screen.getByRole('tab', { name: 'Vắng họp MHC' }))
    expect(await screen.findByRole('heading', { name: 'Vắng họp MHC' })).toBeInTheDocument()
    expect(screen.getByText('Bận công tác')).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Lịch rèn luyện Sức khỏe' }))
    expect(await screen.findByRole('heading', { name: 'Lịch rèn luyện MHC' })).toBeInTheDocument()
    expect(screen.getByText(/Rèn luyện sức khỏe · CLB Cầu lông Chiến Binh/)).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Họp Hội MHC' }))
    expect(await screen.findByRole('heading', { name: 'Họp Hội MHC' })).toBeInTheDocument()
    expect(screen.getByText('Họp Hội MHC tháng 10/2026')).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Tập ngoài CLB' }))
    expect(await screen.findByRole('heading', { name: 'Tập ngoài CLB' })).toBeInTheDocument()
    expect(screen.getByText('Chạy bộ tại nhà')).toBeInTheDocument()

    await user.click(screen.getByRole('tab', { name: 'Biểu đồ thống kê' }))
    expect(await screen.findByRole('heading', { name: 'Biểu đồ thống kê MHC' })).toBeInTheDocument()
    expect(screen.getByText('Hội viên đang hoạt động')).toBeInTheDocument()
  })
})

describe('MHC query keys', () => {
  it('tách cache dữ liệu cá nhân theo nhân viên để không lộ sau khi đổi phiên', () => {
    const range = ['2026-10-01T00:00:00+07:00', '2026-10-31T23:59:59+07:00'] as const
    expect(mhcKeys.sessions('ML-2022-084', ...range)).not.toEqual(
      mhcKeys.sessions('ML-HR-001', ...range),
    )
    expect(mhcKeys.meetings('ML-2022-084', ...range)).not.toEqual(
      mhcKeys.meetings('ML-HR-001', ...range),
    )
    expect(mhcKeys.trainingLogs('ML-2022-084', ...range)).not.toEqual(
      mhcKeys.trainingLogs('ML-HR-001', ...range),
    )
  })
})
