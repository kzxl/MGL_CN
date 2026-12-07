import { describe, expect, it } from 'vitest'

import { computeEngagementPoints, engagementLevel } from '@/features/engagement/engagement-points'
import { formatTodayLong, greetingForTime, vietnamHour } from '@/lib/date-format'

describe('Dữ liệu thật trên trang chủ', () => {
  it('hiển thị ngày hiện tại theo múi giờ Việt Nam', () => {
    expect(formatTodayLong(new Date('2026-10-26T18:00:00Z'))).toBe(
      'Thứ Ba, ngày 27 tháng 10 năm 2026',
    )
  })

  it('đổi lời chào theo buổi và luôn dùng giờ Việt Nam', () => {
    expect(vietnamHour(new Date('2026-10-26T18:00:00Z'))).toBe(1)
    expect(greetingForTime(new Date('2026-10-26T22:00:00Z'))).toBe('Chào buổi sáng')
    expect(greetingForTime(new Date('2026-10-27T04:59:00Z'))).toBe('Chào buổi sáng')
    expect(greetingForTime(new Date('2026-10-27T05:00:00Z'))).toBe('Chào buổi chiều')
    expect(greetingForTime(new Date('2026-10-27T10:59:00Z'))).toBe('Chào buổi chiều')
    expect(greetingForTime(new Date('2026-10-27T11:00:00Z'))).toBe('Chào buổi tối')
    expect(greetingForTime(new Date('2026-10-26T21:00:00Z'))).toBe('Chào buổi tối')
  })

  it('tính điểm từ hoạt động thật, tài khoản mới bắt đầu từ 0', () => {
    expect(computeEngagementPoints({ activeEvents: 0, joinedClubs: 0, appreciations: 0 })).toBe(0)
    expect(computeEngagementPoints({ activeEvents: 2, joinedClubs: 1, appreciations: 3 })).toBe(65)
  })

  it('tính cấp và tiến độ lên cấp kế tiếp', () => {
    expect(engagementLevel(0)).toEqual({ level: 1, progress: 0, toNext: 100 })
    expect(engagementLevel(65)).toEqual({ level: 1, progress: 65, toNext: 35 })
    expect(engagementLevel(120)).toEqual({ level: 2, progress: 20, toNext: 80 })
  })
})
