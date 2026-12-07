import { randomUUID } from 'node:crypto'

import type { AppDatabase } from './data-store.js'
import { MlgApiError, mlgApiRequest } from './mlg-mhc-api.js'

type JsonObject = Record<string, unknown>

const PAGE_LENGTH = 200
const MAX_PAGES = 200
const DIRECTORY_LOCAL_TYPE = 'mlg_employee'
const MLG_DIRECTORY_TYPE = 'nhan-vien'

export interface MlgDirectoryRecord {
  employeeCode: string
  fullName: string
  department: string
  jobTitle: string
  company: string
  mlgEmployeeId: number
}

export interface MlgDirectoryFetchResult {
  records: MlgDirectoryRecord[]
  total: number
  pages: number
  activeOnly: boolean
}

export interface MlgDirectoryImportResult {
  total: number
  pages: number
  activeOnly: boolean
  inserted: number
  updated: number
}

function asObject(value: unknown): JsonObject | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as JsonObject)
    : undefined
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined
}

function asNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function mapDirectoryItem(item: unknown): MlgDirectoryRecord | undefined {
  const row = asObject(item)
  if (!row) return undefined
  const employeeCode = asString(row.maNhanVien)?.toUpperCase()
  const mlgEmployeeId = asNumber(row.id)
  if (!employeeCode || mlgEmployeeId === undefined) return undefined
  return {
    employeeCode,
    fullName: asString(row.tenNhanVien) ?? employeeCode,
    department: asString(row.boPhan) ?? 'Chưa cập nhật',
    jobTitle: asString(row.chucVu) ?? 'Nhân viên',
    company: asString(row.congTy) ?? 'Mỹ Lan Group',
    mlgEmployeeId,
  }
}

/**
 * Đọc danh bạ nhân viên thật từ MLG API bằng session của tài khoản đang thao tác.
 * Mặc định chỉ lấy nhân viên đang làm việc; không lưu ảnh base64 vào DB.
 */
export async function fetchMlgEmployeeDirectory(
  database: AppDatabase,
  userId: string,
  options: { includeResigned?: boolean } = {},
): Promise<MlgDirectoryFetchResult> {
  const records = new Map<string, MlgDirectoryRecord>()
  const activeOnly = options.includeResigned !== true
  let total = 0
  let pages = 0

  for (let page = 1; page <= MAX_PAGES; page += 1) {
    const query = new URLSearchParams({
      PageNo: String(page),
      PageLength: String(PAGE_LENGTH),
      OrderBy: 'MaNhanVienAsc',
      ...(activeOnly ? { TrangThai: 'DangLamViec' } : {}),
    })
    const { response, body } = await mlgApiRequest(
      database,
      userId,
      `/nhan-vien/tim-kiem?${query.toString()}`,
    )
    if (!response.ok || body?.isSuccess === false)
      throw new MlgApiError(
        response.status === 401 ? 401 : 502,
        'MLG_DIRECTORY_FETCH_FAILED',
        'Không lấy được danh bạ nhân viên từ MLG API.',
      )
    if (!Array.isArray(body?.result))
      throw new MlgApiError(
        502,
        'MLG_DIRECTORY_INVALID_RESPONSE',
        'MLG API trả về định dạng danh bạ không hợp lệ.',
      )

    for (const item of body.result) {
      const record = mapDirectoryItem(item)
      if (record) records.set(record.employeeCode, record)
    }
    pages = page
    total = asNumber(body.total) ?? records.size
    if (body.result.length < PAGE_LENGTH || records.size >= total) break
  }

  return { records: [...records.values()], total: total || records.size, pages, activeOnly }
}

async function uniqueEmail(database: AppDatabase, employeeCode: string) {
  const base = `${employeeCode.toLowerCase()}@mylan.local`
  const owner = await database.get('SELECT id FROM users WHERE LOWER(email)=LOWER(?)', [base])
  return owner ? `${employeeCode.toLowerCase()}-${randomUUID().slice(0, 8)}@mylan.local` : base
}

export async function upsertMlgDirectoryRecords(
  database: AppDatabase,
  records: MlgDirectoryRecord[],
): Promise<{ inserted: number; updated: number }> {
  let inserted = 0
  let updated = 0

  await database.transaction(async (transaction) => {
    for (const record of records) {
      const employeeCode = record.employeeCode.trim().toUpperCase()
      if (!employeeCode) continue
      const existing = await transaction.get<{ id: string }>(
        'SELECT id FROM users WHERE employee_id=?',
        [employeeCode],
      )
      if (existing) {
        await transaction.run(
          'UPDATE users SET full_name=?,department=?,job_title=?,company=? WHERE id=?',
          [record.fullName, record.department, record.jobTitle, record.company, existing.id],
        )
        updated += 1
      } else {
        const id = `mlg-${employeeCode.toLowerCase()}`
        const collision = await transaction.get('SELECT id FROM users WHERE id=?', [id])
        if (collision)
          throw new Error(`Mã nhân viên ${employeeCode} xung đột ID người dùng hiện có.`)
        const email = await uniqueEmail(transaction, employeeCode)
        await transaction.run(
          `INSERT INTO users
             (id,employee_id,full_name,email,department,job_title,site,company,roles,roles_override,
              env_roles,password_hash,completed_onboarding,avatar_url,avatar_source)
           VALUES (?,?,?,?,?,?,?,?,?,?,?,?,?,?,?)`,
          [
            id,
            employeeCode,
            record.fullName,
            email,
            record.department,
            record.jobTitle,
            'MLG',
            record.company,
            JSON.stringify(['EMPLOYEE']),
            0,
            null,
            'external:mlg-directory',
            0,
            null,
            'MLG',
          ],
        )
        inserted += 1
      }

      await transaction.run(
        `INSERT INTO mlg_sync_map (local_type,local_id,mlg_type,mlg_id,synced_at)
         VALUES (?,?,?,?,?)
         ON CONFLICT(local_type,local_id) DO UPDATE SET
           mlg_type=excluded.mlg_type,
           mlg_id=excluded.mlg_id,
           synced_at=excluded.synced_at`,
        [
          DIRECTORY_LOCAL_TYPE,
          employeeCode,
          MLG_DIRECTORY_TYPE,
          String(record.mlgEmployeeId),
          new Date().toISOString(),
        ],
      )
    }
  })

  return { inserted, updated }
}

export async function importMlgEmployeeDirectory(
  database: AppDatabase,
  userId: string,
  options: { includeResigned?: boolean } = {},
): Promise<MlgDirectoryImportResult> {
  const fetched = await fetchMlgEmployeeDirectory(database, userId, options)
  const changed = await upsertMlgDirectoryRecords(database, fetched.records)
  return {
    total: fetched.total,
    pages: fetched.pages,
    activeOnly: fetched.activeOnly,
    inserted: changed.inserted,
    updated: changed.updated,
  }
}
