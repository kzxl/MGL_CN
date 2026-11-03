import { getVietnamDateParts } from '@/features/events/event-format'
import type { MhcMemberInput, MhcRiskLevel } from '@/features/mhc/mhc-types'

export function toVietnamIso(localValue: string): string {
  const trimmed = localValue.trim()
  if (!trimmed) return ''
  if (/[zZ]$|[+-]\d{2}:\d{2}$/.test(trimmed)) return trimmed
  return `${trimmed.length === 16 ? `${trimmed}:00` : trimmed}+07:00`
}

export function toDateTimeLocal(iso: string): string {
  if (!iso) return ''
  const parts = getVietnamDateParts(iso)
  return `${String(parts.year).padStart(4, '0')}-${String(parts.month).padStart(2, '0')}-${String(
    parts.day,
  ).padStart(2, '0')}T${parts.hhmm}`
}

export function parseCsv(text: string): string[][] {
  const rows: string[][] = []
  let row: string[] = []
  let cell = ''
  let quoted = false
  for (let index = 0; index < text.length; index += 1) {
    const character = text[index]
    if (quoted) {
      if (character === '"') {
        if (text[index + 1] === '"') {
          cell += '"'
          index += 1
        } else {
          quoted = false
        }
      } else {
        cell += character
      }
      continue
    }
    if (character === '"') quoted = true
    else if (character === ',') {
      row.push(cell)
      cell = ''
    } else if (character === '\n') {
      row.push(cell)
      rows.push(row)
      row = []
      cell = ''
    } else if (character !== '\r') {
      cell += character
    }
  }
  if (cell || row.length > 0) {
    row.push(cell)
    rows.push(row)
  }
  return rows.filter((item) => item.some((value) => value.trim()))
}

const HEADER_ALIASES: Record<string, keyof MhcMemberInput> = {
  employeeid: 'employeeId',
  'mã nhân viên': 'employeeId',
  manv: 'employeeId',
  joinedat: 'joinedAt',
  'ngày gia nhập': 'joinedAt',
  reasonin: 'reasonIn',
  'lý do gia nhập': 'reasonIn',
  sport: 'sport',
  'môn thể thao': 'sport',
  notes: 'notes',
  'ghi chú': 'notes',
  screeningyear: 'screeningYear',
  'năm sàng lọc': 'screeningYear',
  risklevel: 'riskLevel',
  'mức rủi ro': 'riskLevel',
  screeningreason: 'screeningReason',
  'lý do sàng lọc': 'screeningReason',
  clubid: 'clubId',
  club: 'clubId',
  'mã clb': 'clubId',
}

export function parseMhcImportCsv(text: string): {
  rows: MhcMemberInput[]
  errors: Array<{ row: number; message: string }>
} {
  const table = parseCsv(text)
  if (table.length === 0) return { rows: [], errors: [{ row: 0, message: 'File CSV trống.' }] }
  const header = table[0].map((value) => value.trim().toLocaleLowerCase('vi'))
  const keys = header.map((value) => HEADER_ALIASES[value])
  if (!keys.includes('employeeId'))
    return { rows: [], errors: [{ row: 1, message: 'Thiếu cột employeeId (mã nhân viên).' }] }
  const rows: MhcMemberInput[] = []
  const errors: Array<{ row: number; message: string }> = []
  for (let index = 1; index < table.length; index += 1) {
    const values = table[index]
    const record: Record<string, string> = {}
    keys.forEach((key, column) => {
      if (key) record[key] = (values[column] ?? '').trim()
    })
    if (!record.employeeId) {
      errors.push({ row: index + 1, message: 'Thiếu mã nhân viên.' })
      continue
    }
    const riskLevel = record.riskLevel?.toUpperCase()
    if (riskLevel && !['LOW', 'MEDIUM', 'HIGH'].includes(riskLevel)) {
      errors.push({ row: index + 1, message: `Mức rủi ro không hợp lệ: ${record.riskLevel}.` })
      continue
    }
    const screeningYear = record.screeningYear ? Number(record.screeningYear) : undefined
    if (screeningYear !== undefined && !Number.isFinite(screeningYear)) {
      errors.push({ row: index + 1, message: 'Năm sàng lọc không hợp lệ.' })
      continue
    }
    rows.push({
      employeeId: record.employeeId,
      ...(record.joinedAt ? { joinedAt: record.joinedAt } : {}),
      ...(record.reasonIn ? { reasonIn: record.reasonIn } : {}),
      ...(record.sport ? { sport: record.sport } : {}),
      ...(record.notes ? { notes: record.notes } : {}),
      ...(screeningYear !== undefined ? { screeningYear } : {}),
      ...(riskLevel ? { riskLevel: riskLevel as MhcRiskLevel } : {}),
      ...(record.screeningReason ? { screeningReason: record.screeningReason } : {}),
      ...(record.clubId ? { clubId: record.clubId } : {}),
    })
  }
  return { rows, errors }
}

export const CSV_TEMPLATE =
  'employeeId,joinedAt,reasonIn,sport,notes,screeningYear,riskLevel,screeningReason,clubId\nMLG00033,2026-05-25,Viêm gan,Đá bóng,22,2026,HIGH,Viêm gan,cau-long-chien-binh\n'

export function currentMonthRange(): { from: string; to: string } {
  const now = new Date()
  const start = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), 1))
  const end = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth() + 1, 0, 23, 59, 59))
  return { from: start.toISOString(), to: end.toISOString() }
}
