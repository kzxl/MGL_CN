import { randomUUID } from 'node:crypto'

import type { AppDatabase } from './data-store.js'
import { saveMlgAvatarFile } from './mlg-avatar.js'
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
  rawAvatar?: string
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
    ...(typeof row.hinhAnh === 'string' && row.hinhAnh.trim()
      ? { rawAvatar: row.hinhAnh.trim() }
      : {}),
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

export interface MlgAvatarSyncResult {
  totalUsers: number
  synced: number
  skippedCustom: number
  alreadyHad: number
  noPhoto: number
}

/**
 * Đồng bộ ảnh đại diện từ MLG API ra file tĩnh `/uploads/avatars/<CODE>.<ext>`
 * cho toàn bộ nhân viên chưa có ảnh (giữ nguyên không ghi đè ảnh tự tải lên `CUSTOM`).
 */
export async function syncMlgEmployeeAvatars(
  database: AppDatabase,
  userId: string,
  uploadDirectory: string,
): Promise<MlgAvatarSyncResult> {
  const users = await database.all<{
    id: string
    employee_id: string
    avatar_url: string | null
    avatar_source: string | null
  }>('SELECT id, employee_id, avatar_url, avatar_source FROM users ORDER BY employee_id ASC')

  let synced = 0
  let skippedCustom = 0
  let alreadyHad = 0
  let noPhoto = 0

  // Bước 1: Lấy sẵn từ danh bạ `/nhan-vien/tim-kiem` nếu endpoint trả kèm `hinhAnh`
  const directoryAvatars = new Map<string, string>()
  try {
    const dir = await fetchMlgEmployeeDirectory(database, userId, { includeResigned: false })
    for (const rec of dir.records) {
      if (rec.rawAvatar) directoryAvatars.set(rec.employeeCode.toUpperCase(), rec.rawAvatar)
    }
  } catch (err) {
    if (err instanceof MlgApiError && err.status === 401) throw err
  }

  // Bước 2: Lọc các nhân viên cần đồng bộ ảnh (chưa có ảnh hoặc vẫn đang dùng data:image base64 nặng)
  const pending: Array<{ id: string; employeeCode: string }> = []
  for (const u of users) {
    if (u.avatar_source === 'CUSTOM') {
      skippedCustom += 1
      continue
    }
    const code = (u.employee_id || '').trim().toUpperCase()
    if (!code) continue
    if (u.avatar_url && u.avatar_url.startsWith('/uploads/avatars/')) {
      alreadyHad += 1
      continue
    }
    const fromDir = directoryAvatars.get(code)
    if (fromDir) {
      const savedUrl = saveMlgAvatarFile(uploadDirectory, code, fromDir)
      if (savedUrl) {
        await database.run("UPDATE users SET avatar_url=?, avatar_source='MLG' WHERE id=?", [
          savedUrl,
          u.id,
        ])
        synced += 1
        continue
      }
    }
    pending.push({ id: u.id, employeeCode: code })
  }

  // Bước 3: Với nhân viên chưa có `hinhAnh` từ danh bạ, gọi `/nhan-vien/getMa/:code` theo lô 8 request song song
  const CONCURRENCY = 8
  for (let i = 0; i < pending.length; i += CONCURRENCY) {
    const batch = pending.slice(i, i + CONCURRENCY)
    await Promise.all(
      batch.map(async (item) => {
        try {
          const { response, body } = await mlgApiRequest(
            database,
            userId,
            `/nhan-vien/getMa/${encodeURIComponent(item.employeeCode)}`,
          )
          if (response.status === 401) {
            throw new MlgApiError(
              401,
              'MLG_SESSION_EXPIRED',
              'Phiên MLG API đã hết hạn. Vui lòng đăng xuất và đăng nhập lại bằng tài khoản MLG.',
            )
          }
          const result = asObject(body?.result)
          const rawImg = result?.hinhAnh
          const savedUrl = saveMlgAvatarFile(uploadDirectory, item.employeeCode, rawImg)
          if (savedUrl) {
            await database.run("UPDATE users SET avatar_url=?, avatar_source='MLG' WHERE id=?", [
              savedUrl,
              item.id,
            ])
            synced += 1
          } else {
            noPhoto += 1
          }
        } catch (err) {
          if (err instanceof MlgApiError && err.status === 401) throw err
          noPhoto += 1
        }
      }),
    )
  }

  return {
    totalUsers: users.length,
    synced,
    skippedCustom,
    alreadyHad,
    noPhoto,
  }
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
