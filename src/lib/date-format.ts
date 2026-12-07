const WEEKDAYS = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']

/** Giờ Việt Nam (0–23) của một thời điểm bất kỳ. */
export function vietnamHour(date = new Date()): number {
  const hour = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Ho_Chi_Minh',
    hour: '2-digit',
    hourCycle: 'h23',
  }).format(date)
  return Number(hour)
}

/** Lời chào theo buổi, dùng giờ Việt Nam thay vì múi giờ máy người dùng. */
export function greetingForTime(date = new Date()): string {
  const hour = vietnamHour(date)
  if (hour >= 5 && hour < 12) return 'Chào buổi sáng'
  if (hour >= 12 && hour < 18) return 'Chào buổi chiều'
  return 'Chào buổi tối'
}

/** "Thứ Ba, ngày 27 tháng 10 năm 2026" theo múi giờ Việt Nam. */
export function formatTodayLong(date = new Date()): string {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(date)
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0)
  const year = value('year')
  const month = value('month')
  const day = value('day')
  const weekday = WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()] ?? ''
  return `${weekday}, ngày ${day} tháng ${month} năm ${year}`
}
