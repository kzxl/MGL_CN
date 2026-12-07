import { describe, expect, it } from 'vitest'

import { ENGAGEMENT_POINT_VALUES } from '@/features/engagement/engagement-points'
import { mapEvent, type ApiEvent } from '@/features/events/api-event-service'

const now = new Date('2026-10-27T12:00:00Z')
const base: ApiEvent = {
  id: 'event-test',
  title: 'Sự kiện kiểm thử trạng thái',
  category: 'CULTURE',
  start_at: '2026-11-01T00:00:00Z',
  end_at: '2026-11-01T02:00:00Z',
  location: 'Hội trường',
  capacity: 10,
  registered_count: 2,
  description: 'Mô tả sự kiện kiểm thử trạng thái.',
  status: 'PUBLISHED',
}

describe('mapEvent', () => {
  it('suy ra UPCOMING khi sự kiện chưa bắt đầu', () => {
    expect(mapEvent(base, now).status).toBe('UPCOMING')
  })

  it('suy ra ONGOING khi đang diễn ra', () => {
    expect(
      mapEvent({ ...base, start_at: '2026-10-27T11:00:00Z', end_at: '2026-10-27T13:00:00Z' }, now)
        .status,
    ).toBe('ONGOING')
  })

  it('suy ra COMPLETED khi đã kết thúc, kể cả đúng mốc end_at', () => {
    expect(
      mapEvent({ ...base, start_at: '2026-10-26T11:00:00Z', end_at: '2026-10-27T11:00:00Z' }, now)
        .status,
    ).toBe('COMPLETED')
    expect(
      mapEvent({ ...base, start_at: '2026-10-26T11:00:00Z', end_at: '2026-10-27T12:00:00Z' }, now)
        .status,
    ).toBe('COMPLETED')
  })

  it('giữ CANCELLED bất kể thời gian', () => {
    expect(mapEvent({ ...base, status: 'CANCELLED' }, now).status).toBe('CANCELLED')
  })

  it('đóng đăng ký khi đã hủy hoặc đã bắt đầu', () => {
    expect(mapEvent({ ...base, status: 'CANCELLED' }, now).availability).toBe('REGISTRATION_CLOSED')
    expect(
      mapEvent({ ...base, start_at: '2026-10-27T11:00:00Z', end_at: '2026-10-27T13:00:00Z' }, now)
        .availability,
    ).toBe('REGISTRATION_CLOSED')
  })

  it('báo FULL_WAITLIST khi đủ chỗ và AVAILABLE khi còn chỗ', () => {
    expect(mapEvent({ ...base, registered_count: 10 }, now).availability).toBe('FULL_WAITLIST')
    expect(mapEvent(base, now).availability).toBe('AVAILABLE')
  })

  it('dùng start_at làm hạn đăng ký', () => {
    expect(mapEvent(base, now).registrationDeadline).toBe(base.start_at)
  })

  it('dùng đúng điểm sự kiện từ công thức gắn kết chung', () => {
    expect(mapEvent(base, now).engagementPoints).toBe(ENGAGEMENT_POINT_VALUES.event)
  })
})
