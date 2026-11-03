import { describe, expect, it } from 'vitest'

import {
  getVietnamTodayCursor,
  getVietnamTodayParts,
  isSameVietnamDay,
} from '@/features/calendar/calendar-utils'

describe('Ngày hiện tại theo múi giờ Việt Nam', () => {
  it('tính đúng ngày khi ranh giới UTC và giờ Việt Nam khác nhau', () => {
    expect(getVietnamTodayParts(new Date('2026-10-31T16:59:00Z'))).toEqual({
      year: 2026,
      month: 10,
      day: 31,
    })
    expect(getVietnamTodayParts(new Date('2026-10-31T17:00:00Z'))).toEqual({
      year: 2026,
      month: 11,
      day: 1,
    })
  })

  it('trả cursor tháng theo múi giờ Việt Nam', () => {
    expect(getVietnamTodayCursor(new Date('2026-10-31T16:59:00Z'))).toEqual({
      year: 2026,
      monthIndex: 9,
    })
    expect(getVietnamTodayCursor(new Date('2026-10-31T17:00:00Z'))).toEqual({
      year: 2026,
      monthIndex: 10,
    })
  })

  it('isSameVietnamDay so đủ ngày, tháng và năm', () => {
    const target = { year: 2026, month: 11, day: 1 }
    expect(isSameVietnamDay('2026-11-01T00:30:00+07:00', target)).toBe(true)
    expect(isSameVietnamDay('2026-10-31T23:30:00+07:00', target)).toBe(false)
    expect(isSameVietnamDay('2025-11-01T00:30:00+07:00', target)).toBe(false)
    expect(isSameVietnamDay('2026-12-01T00:30:00+07:00', target)).toBe(false)
  })
})
