import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { afterEach, describe, expect, it } from 'vitest'

import { AppRoutes } from '@/app/router'
import { clearSession } from '@/features/auth/auth-storage'
import {
  clearRegistrations,
  loadRegistrations,
  upsertRegistration,
} from '@/features/events/registration/registration-storage'
import type { EventRegistration } from '@/features/events/registration/registration-types'
import { renderWithProviders } from '@/test/utils'

const SAMPLE_TICKET: EventRegistration = {
  id: 'ticket-admin-checkin-001',
  ticketId: 'ticket-admin-checkin-001',
  eventId: 'giai-cau-long-my-lan-open-2026',
  employeeId: 'ML-2020-042',
  status: 'REGISTERED',
  registeredAt: '2026-10-01T08:00:00+07:00',
  updatedAt: '2026-10-01T08:00:00+07:00',
  attendeeName: 'Trần Quốc Bảo',
  employeeCode: 'ML-2020-042',
  department: 'Khối Công nghệ số & IoT',
  acceptedRules: true,
  qrPayload: 'mylan-connect://ticket/ticket-admin-checkin-001',
}

afterEach(() => {
  clearRegistrations()
  clearSession()
})

describe('Admin check-in', () => {
  it('check-in thành công bằng mã QR và cập nhật trạng thái vé', async () => {
    upsertRegistration(SAMPLE_TICKET)
    renderWithProviders(<AppRoutes />, { route: '/admin/checkin', authed: 'admin' })

    expect(
      await screen.findByRole('heading', { level: 1, name: 'Check-in sự kiện' }),
    ).toBeInTheDocument()

    await userEvent.type(screen.getByLabelText('Mã vé QR'), SAMPLE_TICKET.qrPayload as string)
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận check-in' }))

    expect(await screen.findByText(/Chào mừng Trần Quốc Bảo/)).toBeInTheDocument()
    expect(screen.getByText(/ML-2020-042 · Khối Công nghệ số & IoT/)).toBeInTheDocument()
    await waitFor(() =>
      expect(loadRegistrations().find((item) => item.id === SAMPLE_TICKET.id)?.status).toBe(
        'CHECKED_IN',
      ),
    )
  })

  it('báo lỗi khi mã vé không tồn tại hoặc đã check-in', async () => {
    renderWithProviders(<AppRoutes />, { route: '/admin/checkin', authed: 'admin' })
    await screen.findByRole('heading', { level: 1, name: 'Check-in sự kiện' })

    await userEvent.type(screen.getByLabelText('Mã vé QR'), 'khong-ton-tai')
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận check-in' }))

    expect(await screen.findByRole('alert')).toHaveTextContent('Mã vé không hợp lệ')

    upsertRegistration({
      ...SAMPLE_TICKET,
      status: 'CHECKED_IN',
      checkedInAt: new Date().toISOString(),
    })
    await userEvent.clear(screen.getByLabelText('Mã vé QR'))
    await userEvent.type(screen.getByLabelText('Mã vé QR'), SAMPLE_TICKET.id)
    await userEvent.click(screen.getByRole('button', { name: 'Xác nhận check-in' }))
    expect(await screen.findByRole('alert')).toHaveTextContent('đã được check-in')
  })
})
