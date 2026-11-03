/** Giá trị form sự kiện quản trị — dùng chung cho validate ở client (khớp server). */
export interface EventFormValues {
  title: string
  category: string
  startAt: string
  location: string
  capacity: string | number
  description: string
}

export type EventFormErrors = Partial<
  Record<'title' | 'category' | 'startAt' | 'location' | 'capacity' | 'description', string>
>

export interface EventFormValidation {
  valid: boolean
  errors: EventFormErrors
}

/** Khớp eventInput/eventUpdateInput ở server/app.ts. */
export function validateEventFormInput(values: EventFormValues): EventFormValidation {
  const errors: EventFormErrors = {}
  if (values.title.trim().length < 5) errors.title = 'Tên sự kiện cần tối thiểu 5 ký tự.'
  if (values.location.trim().length < 2) errors.location = 'Địa điểm cần tối thiểu 2 ký tự.'
  if (values.description.trim().length < 10) errors.description = 'Mô tả cần tối thiểu 10 ký tự.'
  const capacity = Number(values.capacity)
  if (!Number.isInteger(capacity) || capacity < 1 || capacity > 10000)
    errors.capacity = 'Sức chứa phải là số nguyên từ 1 đến 10000.'
  if (!values.category.trim()) errors.category = 'Vui lòng chọn danh mục.'
  const start = values.startAt.trim() ? new Date(values.startAt) : null
  if (!start || Number.isNaN(start.getTime())) errors.startAt = 'Thời gian bắt đầu không hợp lệ.'
  return { valid: Object.keys(errors).length === 0, errors }
}
