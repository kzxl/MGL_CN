import { describe, expect, it } from 'vitest'

import { formatFullDate, formatTimeRange } from '@/features/events/event-format'

describe('event format', () => {
  it('hiển thị timestamp PostgreSQL theo múi giờ Việt Nam', () => {
    expect(formatFullDate('2026-09-30T07:00:00.000Z')).toBe('Thứ Tư, 30/09/2026')
    expect(formatTimeRange('2026-09-30T07:00:00.000Z', '2026-09-30T09:30:00.000Z')).toBe(
      '14:00 - 16:30',
    )
  })

  it('giữ nguyên giờ địa phương từ dữ liệu mock có offset', () => {
    expect(formatTimeRange('2026-10-17T07:30:00+07:00', '2026-10-17T16:30:00+07:00')).toBe(
      '07:30 - 16:30',
    )
  })
})
