import { render, screen } from '@testing-library/react'
import { afterEach, describe, expect, it, vi } from 'vitest'

import { ToastProvider } from '@/components/ui/Toast'
import { MhcAbsencesTab } from '@/features/admin/mhc/MhcAbsencesTab'
import type { AdminMhcAbsence } from '@/features/mhc/mhc-types'

const { ABSENCE_ROW } = vi.hoisted(() => ({
  ABSENCE_ROW: {
    id: 'attendance-secret',
    sessionId: 'session-cau-long-1029',
    sessionTitle: 'Buổi tập CLB',
    clubId: 'cau-long-chien-binh',
    clubName: 'CLB Cầu lông Chiến Binh',
    startsAt: '2026-10-29T17:45:00+07:00',
    endsAt: '2026-10-29T19:15:00+07:00',
    employeeId: 'MLG00033',
    name: 'Hàn Thanh Nhân',
    department: 'MDS - Sale',
    company: 'Mỹ Lan Group',
    status: 'EXCUSED',
    reason: 'Bệnh tim bẩm sinh',
    recordedAt: '2026-10-29T10:00:00+07:00',
    recordedBy: 'Trần Thu Hà',
    source: 'SELF',
    kind: 'SESSION',
  } satisfies AdminMhcAbsence,
}))

vi.mock('@/features/admin/mhc/mhc-admin-query', () => ({
  useAdminMhcAbsences: () => ({ data: [ABSENCE_ROW], isPending: false, isError: false }),
  useUpdateMhcAttendance: () => ({ mutate: vi.fn(), isPending: false }),
}))

afterEach(() => {
  vi.restoreAllMocks()
})

describe('MhcAbsencesTab — phòng thủ nhiều lớp cho lý do sức khỏe', () => {
  it('không render reason từ cache khi không có MHC_MANAGER', () => {
    render(
      <ToastProvider>
        <MhcAbsencesTab canViewSensitive={false} />
      </ToastProvider>,
    )

    expect(screen.getByText('Đã ẩn lý do')).toBeInTheDocument()
    expect(screen.queryByText('Bệnh tim bẩm sinh')).not.toBeInTheDocument()
  })

  it('hiển thị reason khi có MHC_MANAGER', () => {
    render(
      <ToastProvider>
        <MhcAbsencesTab canViewSensitive />
      </ToastProvider>,
    )

    expect(screen.getByText('Bệnh tim bẩm sinh')).toBeInTheDocument()
    expect(screen.queryByText('Đã ẩn lý do')).not.toBeInTheDocument()
  })
})
