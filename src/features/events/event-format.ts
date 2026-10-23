const WEEKDAYS = ['Chủ Nhật', 'Thứ Hai', 'Thứ Ba', 'Thứ Tư', 'Thứ Năm', 'Thứ Sáu', 'Thứ Bảy']

export function getVietnamDateParts(iso: string): {
  year: number
  month: number
  day: number
  hhmm: string
} {
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Ho_Chi_Minh',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).formatToParts(new Date(iso))
  const value = (type: Intl.DateTimeFormatPartTypes) =>
    Number(parts.find((part) => part.type === type)?.value ?? 0)
  const hour = value('hour')
  const minute = value('minute')
  return {
    year: value('year'),
    month: value('month'),
    day: value('day'),
    hhmm: `${pad(hour)}:${pad(minute)}`,
  }
}

function pad(value: number): string {
  return String(value).padStart(2, '0')
}

/** "Thứ Bảy, 07/11/2026" */
export function formatFullDate(iso: string): string {
  const { year, month, day } = getVietnamDateParts(iso)
  const weekday = WEEKDAYS[new Date(Date.UTC(year, month - 1, day)).getUTCDay()] ?? ''
  return `${weekday}, ${pad(day)}/${pad(month)}/${year}`
}

/** "07/11/2026" */
export function formatShortDate(iso: string): string {
  const { year, month, day } = getVietnamDateParts(iso)
  return `${pad(day)}/${pad(month)}/${year}`
}

/** "07:30 - 17:00" */
export function formatTimeRange(startIso: string, endIso: string): string {
  return `${getVietnamDateParts(startIso).hhmm} - ${getVietnamDateParts(endIso).hhmm}`
}
