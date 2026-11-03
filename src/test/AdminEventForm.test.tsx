import { describe, expect, it } from 'vitest'

import { validateEventFormInput } from '@/features/admin/admin-event-form-utils'

const validValues = {
  title: 'Ngày hội Gia đình Mỹ Lan',
  category: 'CULTURE',
  startAt: '2026-11-20T08:00',
  location: 'Tòa Innovation',
  capacity: '200',
  description: 'Ngày hội kết nối gia đình và đồng nghiệp.',
}

describe('validateEventFormInput', () => {
  it('chấp nhận dữ liệu hợp lệ', () => {
    expect(validateEventFormInput(validValues)).toEqual({ valid: true, errors: {} })
  })

  it('báo lỗi tên, địa điểm, mô tả và sức chứa khớp server', () => {
    const result = validateEventFormInput({
      ...validValues,
      title: 'Bốn',
      location: 'A',
      description: 'Ngắn',
      capacity: '0',
    })
    expect(result.valid).toBe(false)
    expect(Object.keys(result.errors)).toEqual(
      expect.arrayContaining(['title', 'location', 'description', 'capacity']),
    )
  })

  it('báo lỗi khi sức chứa vượt 10000 hoặc không phải số nguyên', () => {
    expect(validateEventFormInput({ ...validValues, capacity: '10001' }).valid).toBe(false)
    expect(validateEventFormInput({ ...validValues, capacity: '10.5' }).valid).toBe(false)
  })

  it('báo lỗi khi thiếu thời gian bắt đầu thay vì tạo Date không hợp lệ', () => {
    const result = validateEventFormInput({ ...validValues, startAt: '' })
    expect(result.valid).toBe(false)
    expect(result.errors.startAt).toBeTruthy()
  })
})
