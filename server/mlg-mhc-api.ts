import { createHash } from 'node:crypto'

import type { AppDatabase } from './data-store.js'
import { normalizeMlgImage } from './mlg-avatar.js'
import { decryptToken, encryptToken } from './token-vault.js'

const DEFAULT_MLG_API_BASE_URL = 'https://mlgapi.mylanhosting.com'
const DEVICE_ID_HEADER = 'mylan-connect|server|server|0cpu'
const REQUEST_TIMEOUT_MS = 15_000
const ACCESS_REFRESH_SKEW_MS = 60_000

type JsonObject = Record<string, unknown>

export interface MlgApiTokenPair {
  accessToken: string
  refreshToken?: string
  accessExpiresAt?: string
  refreshExpiresAt?: string
  employeeId?: number
  employeeCode?: string
  fullName?: string
}

export interface MlgApiSession {
  userId: string
  employeeCode: string
  employeeId?: number
  accessToken: string
  refreshToken?: string
  accessExpiresAt?: string
  refreshExpiresAt?: string
}

interface MlgApiSessionRow {
  user_id: string
  employee_code: string
  mlg_employee_id: number | null
  access_token_enc: string
  refresh_token_enc: string | null
  access_expires_at: string | null
  refresh_expires_at: string | null
  updated_at: string
  [key: string]: unknown
}

export interface MlgSyncAbsenceInput {
  localType: string
  localId: string
  date: string
  reason: string
}

export interface MlgMhcMemberRecord {
  idNhanVien: number
  employeeCode: string
  fullName: string
  joinedAt?: string
  leftAt?: string
  reasonIn?: string
  reasonOut?: string
  sport?: string
  notes?: string
  department?: string
  jobTitle?: string
  company?: string
  avatarUrl?: string
}

export class MlgApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message)
    this.name = 'MlgApiError'
  }
}

export function mlgApiBaseUrl(): string {
  return (process.env.MLG_MHC_API_BASE_URL || DEFAULT_MLG_API_BASE_URL).replace(/\/+$/, '')
}

export function mlgApiSyncEnabled(): boolean {
  return process.env.MLG_MHC_SYNC_ENABLED === 'true'
}

function asObject(value: unknown): JsonObject | undefined {
  return value !== null && typeof value === 'object' && !Array.isArray(value)
    ? (value as JsonObject)
    : undefined
}

function asString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value : undefined
}

function asNumber(value: unknown): number | undefined {
  return typeof value === 'number' && Number.isFinite(value) ? value : undefined
}

function isoDate(value: string): string {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? `${value}T00:00:00+07:00` : value
}

function errorMessage(body: JsonObject | undefined, fallback: string) {
  return (
    asString(body?.errors) ??
    asString(body?.message) ??
    asString(asObject(body?.error)?.details) ??
    fallback
  )
}

async function readJson(response: Response): Promise<JsonObject | undefined> {
  const text = await response.text()
  if (!text) return undefined
  try {
    return asObject(JSON.parse(text) as unknown)
  } catch {
    return undefined
  }
}

async function postMlgApi(
  path: string,
  body: JsonObject,
  token?: string,
  timeoutMs = REQUEST_TIMEOUT_MS,
) {
  const headers: Record<string, string> = {
    Accept: 'application/json',
    'Content-Type': 'application/json',
    'X-Client-Device-Id': DEVICE_ID_HEADER,
  }
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await fetch(`${mlgApiBaseUrl()}${path}`, {
    method: 'POST',
    headers,
    body: JSON.stringify(body),
    signal: AbortSignal.timeout(timeoutMs),
  })
  return { response, body: await readJson(response) }
}

/**
 * Lấy token của chính nhân viên từ mlgapi. Token này được dùng cho các API
 * nghiệp vụ MHC; mlgauth vẫn là nơi xác thực đăng nhập của ứng dụng.
 */
export async function loginMlgApi(
  employeeCode: string,
  password: string,
): Promise<MlgApiTokenPair | undefined> {
  const { response, body } = await postMlgApi(
    '/auth/login',
    {
      employeeCode: employeeCode.trim().toUpperCase(),
      passwordHash: createHash('md5').update(password).digest('hex'),
    },
    undefined,
    5_000,
  )
  if (!response.ok || body?.isSuccess === false) return undefined
  const result = asObject(body?.result)
  const token = asObject(result?.token)
  const accessToken = asString(token?.token)
  if (!accessToken) return undefined
  const nhanVien = asObject(result?.nhanVien)
  return {
    accessToken,
    ...(asString(token?.refreshToken) ? { refreshToken: asString(token?.refreshToken) } : {}),
    ...(asString(token?.validTo) ? { accessExpiresAt: asString(token?.validTo) } : {}),
    ...(asString(token?.refreshTokenExpiryTime)
      ? { refreshExpiresAt: asString(token?.refreshTokenExpiryTime) }
      : {}),
    ...(asNumber(nhanVien?.id) !== undefined ? { employeeId: asNumber(nhanVien?.id) } : {}),
    employeeCode: asString(nhanVien?.maNhanVien) ?? employeeCode.trim().toUpperCase(),
    ...(asString(nhanVien?.hoTen) ?? asString(nhanVien?.fullName)
      ? { fullName: asString(nhanVien?.hoTen) ?? asString(nhanVien?.fullName) }
      : {}),
  }
}

export async function saveMlgApiSession(
  database: AppDatabase,
  userId: string,
  token: MlgApiTokenPair,
) {
  await database.run(
    `INSERT INTO mlg_sessions
       (user_id,employee_code,mlg_employee_id,access_token_enc,refresh_token_enc,
        access_expires_at,refresh_expires_at,updated_at)
     VALUES (?,?,?,?,?,?,?,?)
     ON CONFLICT(user_id) DO UPDATE SET
       employee_code=excluded.employee_code,
       mlg_employee_id=excluded.mlg_employee_id,
       access_token_enc=excluded.access_token_enc,
       refresh_token_enc=excluded.refresh_token_enc,
       access_expires_at=excluded.access_expires_at,
       refresh_expires_at=excluded.refresh_expires_at,
       updated_at=excluded.updated_at`,
    [
      userId,
      token.employeeCode ?? '',
      token.employeeId ?? null,
      encryptToken(token.accessToken),
      token.refreshToken ? encryptToken(token.refreshToken) : null,
      token.accessExpiresAt ?? null,
      token.refreshExpiresAt ?? null,
      new Date().toISOString(),
    ],
  )
}

async function loadMlgApiSessionRow(database: AppDatabase, userId: string) {
  return database.get<MlgApiSessionRow>('SELECT * FROM mlg_sessions WHERE user_id=?', [userId])
}

async function loadMlgApiSession(
  database: AppDatabase,
  userId: string,
): Promise<MlgApiSession | undefined> {
  const row = await loadMlgApiSessionRow(database, userId)
  if (!row) return undefined
  const accessToken = decryptToken(row.access_token_enc)
  if (!accessToken) return undefined
  return {
    userId: row.user_id,
    employeeCode: row.employee_code,
    ...(row.mlg_employee_id !== null ? { employeeId: Number(row.mlg_employee_id) } : {}),
    accessToken,
    ...(decryptToken(row.refresh_token_enc)
      ? { refreshToken: decryptToken(row.refresh_token_enc) }
      : {}),
    ...(row.access_expires_at ? { accessExpiresAt: row.access_expires_at } : {}),
    ...(row.refresh_expires_at ? { refreshExpiresAt: row.refresh_expires_at } : {}),
  }
}

async function refreshMlgApiSession(
  database: AppDatabase,
  session: MlgApiSession,
): Promise<MlgApiSession | undefined> {
  if (!session.refreshToken) return undefined
  const { response, body } = await postMlgApi('/auth/refresh-token', {
    token: session.accessToken,
    refreshToken: session.refreshToken,
  })
  if (!response.ok || body?.isSuccess === false) return undefined
  const result = asObject(body?.result)
  const accessToken = asString(result?.token)
  if (!accessToken) return undefined
  const updated: MlgApiTokenPair = {
    accessToken,
    refreshToken: asString(result?.refreshToken) ?? session.refreshToken,
    accessExpiresAt: asString(result?.validTo) ?? session.accessExpiresAt,
    refreshExpiresAt: asString(result?.refreshTokenExpiryTime) ?? session.refreshExpiresAt,
    employeeId: session.employeeId,
    employeeCode: session.employeeCode,
  }
  await saveMlgApiSession(database, session.userId, updated)
  return {
    ...session,
    accessToken,
    refreshToken: updated.refreshToken,
    accessExpiresAt: updated.accessExpiresAt,
    refreshExpiresAt: updated.refreshExpiresAt,
  }
}

async function ensureAccessToken(database: AppDatabase, userId: string): Promise<MlgApiSession> {
  const session = await loadMlgApiSession(database, userId)
  if (!session) {
    throw new MlgApiError(
      409,
      'MLG_SESSION_REQUIRED',
      'Chưa có phiên MLG API cho tài khoản này. Vui lòng đăng nhập lại.',
    )
  }
  if (session.accessExpiresAt) {
    const expiresAt = new Date(session.accessExpiresAt).getTime()
    if (Number.isFinite(expiresAt) && expiresAt - Date.now() > ACCESS_REFRESH_SKEW_MS) {
      return session
    }
  }
  const refreshed = await refreshMlgApiSession(database, session)
  if (refreshed) return refreshed
  await database.run('DELETE FROM mlg_sessions WHERE user_id=?', [userId])
  throw new MlgApiError(
    401,
    'MLG_REAUTH_REQUIRED',
    'Token MLG đã hết hạn. Vui lòng đăng nhập lại để đồng bộ Hội MHC.',
  )
}

export async function mlgApiRequest(
  database: AppDatabase,
  userId: string,
  path: string,
  init: { method?: 'GET' | 'POST'; body?: JsonObject } = {},
) {
  let session = await ensureAccessToken(database, userId)
  const send = (token: string) =>
    fetch(`${mlgApiBaseUrl()}${path}`, {
      method: init.method ?? 'GET',
      headers: {
        Accept: 'application/json',
        'X-Client-Device-Id': DEVICE_ID_HEADER,
        Authorization: `Bearer ${token}`,
        ...(init.body ? { 'Content-Type': 'application/json' } : {}),
      },
      ...(init.body ? { body: JSON.stringify(init.body) } : {}),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    })
  let response = await send(session.accessToken)
  if (response.status === 401) {
    const refreshed = await refreshMlgApiSession(database, session)
    if (refreshed) {
      session = refreshed
      response = await send(session.accessToken)
    }
  }
  const body = await readJson(response)
  return { response, body }
}

const EMPLOYEE_SYNC_LOCAL_TYPE = 'mlg_employee'

function normalizeEmployeeCode(value: string) {
  return value.trim().toUpperCase()
}

async function recordEmployeeSyncMap(
  database: AppDatabase,
  employeeCode: string,
  mlgEmployeeId: number,
) {
  await database.run(
    `INSERT INTO mlg_sync_map (local_type,local_id,mlg_type,mlg_id,synced_at)
     VALUES (?,?,?,?,?)
     ON CONFLICT(local_type,local_id) DO UPDATE SET
       mlg_type=excluded.mlg_type,
       mlg_id=excluded.mlg_id,
       synced_at=excluded.synced_at`,
    [
      EMPLOYEE_SYNC_LOCAL_TYPE,
      normalizeEmployeeCode(employeeCode),
      'nhan-vien',
      String(mlgEmployeeId),
      new Date().toISOString(),
    ],
  )
}

async function resolveEmployeeId(
  database: AppDatabase,
  userId: string,
  employeeCode: string,
): Promise<number> {
  const normalizedCode = normalizeEmployeeCode(employeeCode)
  const row = await loadMlgApiSessionRow(database, userId)
  // Chỉ tin mlg_employee_id khi phiên MLG thuộc đúng nhân viên đích; tránh ghi dữ liệu
  // của người này bằng id nhân viên của người khác (ví dụ ADMIN đang thao tác).
  if (
    row &&
    normalizeEmployeeCode(row.employee_code) === normalizedCode &&
    row.mlg_employee_id !== null &&
    row.mlg_employee_id !== undefined
  )
    return Number(row.mlg_employee_id)

  const cached = await database.get<{ mlg_id: string | null }>(
    'SELECT mlg_id FROM mlg_sync_map WHERE local_type=? AND local_id=?',
    [EMPLOYEE_SYNC_LOCAL_TYPE, normalizedCode],
  )
  const cachedId = cached?.mlg_id ? Number(cached.mlg_id) : undefined
  if (cachedId !== undefined && Number.isFinite(cachedId) && cachedId > 0) return cachedId

  const { response, body } = await mlgApiRequest(
    database,
    userId,
    `/nhan-vien/getMa/${encodeURIComponent(employeeCode)}`,
  )
  const result = asObject(body?.result)
  const id = asNumber(result?.id)
  if (!response.ok) {
    throw new MlgApiError(
      response.status === 404 ? 404 : 502,
      'MLG_EMPLOYEE_NOT_FOUND',
      `Không tìm thấy nhân viên ${employeeCode} trên hệ thống MLG.`,
    )
  }
  const returnedCode = asString(result?.maNhanVien)
  if (!id || (returnedCode && normalizeEmployeeCode(returnedCode) !== normalizedCode)) {
    throw new MlgApiError(
      502,
      'MLG_EMPLOYEE_MISMATCH',
      `Dữ liệu nhân viên ${employeeCode} trả về từ MLG không khớp mã nhân viên.`,
    )
  }
  await recordEmployeeSyncMap(database, normalizedCode, id)
  return id
}

async function hasSyncMap(database: AppDatabase, localType: string, localId: string) {
  const row = await database.get<{ local_id: string }>(
    'SELECT local_id FROM mlg_sync_map WHERE local_type=? AND local_id=?',
    [localType, localId],
  )
  return Boolean(row)
}

async function recordSyncMap(
  database: AppDatabase,
  localType: string,
  localId: string,
  mlgType: string,
) {
  await database.run(
    `INSERT INTO mlg_sync_map (local_type,local_id,mlg_type,mlg_id,synced_at)
     VALUES (?,?,?,?,?)
     ON CONFLICT(local_type,local_id) DO UPDATE SET synced_at=excluded.synced_at`,
    [localType, localId, mlgType, null, new Date().toISOString()],
  )
}

function ensureSyncSuccess(response: Response, body: JsonObject | undefined) {
  if (!response.ok || body?.isSuccess === false) {
    throw new MlgApiError(
      response.status === 401 ? 401 : 502,
      'MLG_API_SYNC_FAILED',
      errorMessage(body, 'Không đồng bộ được dữ liệu sang MLG API.'),
    )
  }
}

export async function syncMhcMember(
  database: AppDatabase,
  _userId: string,
  employeeCode: string,
  member: {
    id: string
    joinedAt: string
    leftAt: string | null
    reasonIn: string | null
    reasonOut: string | null
    sport: string | null
    notes: string | null
  },
  assignmentClubName?: string | null,
): Promise<'disabled' | 'skipped' | 'synced'> {
  if (!mlgApiSyncEnabled()) return 'disabled'
  // Dữ liệu hội viên phải được ghi bằng token của chính nhân viên sở hữu hồ sơ,
  // không dùng token/ID của ADMIN đang thao tác.
  const owner = await database.get<{ id: string }>('SELECT id FROM users WHERE employee_id=?', [
    normalizeEmployeeCode(employeeCode),
  ])
  if (!owner) return 'skipped'
  if (!(await loadMlgApiSessionRow(database, owner.id))) return 'skipped'
  const idNhanVien = await resolveEmployeeId(database, owner.id, employeeCode)
  const { response, body } = await mlgApiRequest(database, owner.id, '/hoi-mhc/upsert', {
    method: 'POST',
    body: {
      idNhanVien,
      ngayVao: member.joinedAt,
      ...(member.leftAt ? { ngayRa: member.leftAt } : {}),
      ...(member.reasonIn ? { lyDoVao: member.reasonIn } : {}),
      ...(member.reasonOut ? { lyDoRa: member.reasonOut } : {}),
      ...(assignmentClubName || member.sport
        ? { monTheThao: assignmentClubName ?? member.sport ?? undefined }
        : {}),
      ...(member.notes ? { ghiChu: member.notes } : {}),
    },
  })
  ensureSyncSuccess(response, body)
  await recordSyncMap(database, 'mhc_member', member.id, 'hoi-mhc')
  return 'synced'
}

export async function syncMhcTrainingLog(
  database: AppDatabase,
  userId: string,
  employeeCode: string,
  log: {
    id: string
    trainingDate: string
    durationMinutes: number
    activity: string
    location: string | null
    notes: string | null
  },
): Promise<'disabled' | 'already-synced' | 'synced'> {
  if (!mlgApiSyncEnabled()) return 'disabled'
  if (await hasSyncMap(database, 'training_log', log.id)) return 'already-synced'
  const idNhanVien = await resolveEmployeeId(database, userId, employeeCode)
  const details = [log.activity, `${log.durationMinutes} phút`, log.location, log.notes].filter(
    Boolean,
  )
  const { response, body } = await mlgApiRequest(
    database,
    userId,
    '/lich-ren-luyen-suc-khoe/create',
    {
      method: 'POST',
      body: {
        idNhanVien,
        ngay: isoDate(log.trainingDate),
        ghiChu: details.join(' · '),
      },
    },
  )
  ensureSyncSuccess(response, body)
  await recordSyncMap(database, 'training_log', log.id, 'lich-ren-luyen-suc-khoe')
  return 'synced'
}

export async function syncMhcAbsence(
  database: AppDatabase,
  userId: string,
  employeeCode: string,
  input: MlgSyncAbsenceInput,
): Promise<'disabled' | 'already-synced' | 'synced'> {
  if (!mlgApiSyncEnabled()) return 'disabled'
  if (await hasSyncMap(database, input.localType, input.localId)) return 'already-synced'
  const idNhanVien = await resolveEmployeeId(database, userId, employeeCode)
  const { response, body } = await mlgApiRequest(database, userId, '/hoi-mhc-vang-hop/create', {
    method: 'POST',
    body: {
      idNhanVien,
      ngay: isoDate(input.date),
      lyDo: input.reason,
    },
  })
  ensureSyncSuccess(response, body)
  await recordSyncMap(database, input.localType, input.localId, 'hoi-mhc-vang-hop')
  return 'synced'
}

function normalizeMlgDate(value: unknown): string | undefined {
  const text = asString(value)
  if (!text) return undefined
  return /(?:Z|[+-]\d{2}:\d{2})$/.test(text) ? text : `${text}+07:00`
}

/**
 * Đọc danh sách Hội MHC thật từ mlgapi bằng token của người đang thao tác.
 * Chỉ lấy hội viên MHC, không tải toàn bộ danh bạ nhân viên.
 */
export async function fetchMlgMhcMembers(
  database: AppDatabase,
  userId: string,
): Promise<MlgMhcMemberRecord[]> {
  const collected: JsonObject[] = []
  const pageLength = 200
  for (let page = 1; page <= 3; page += 1) {
    const { response, body } = await mlgApiRequest(
      database,
      userId,
      `/hoi-mhc/tim-kiem?PageNo=${page}&PageLength=${pageLength}`,
    )
    if (!response.ok || body?.isSuccess === false) {
      throw new MlgApiError(
        response.status === 401 ? 401 : 502,
        'MLG_MHC_FETCH_FAILED',
        errorMessage(body, 'Không lấy được danh sách Hội MHC từ MLG API.'),
      )
    }
    const result = Array.isArray(body?.result) ? body.result : []
    for (const item of result) {
      const row = asObject(item)
      if (row) collected.push(row)
    }
    const total = asNumber(body?.total) ?? collected.length
    if (result.length < pageLength || collected.length >= total) break
  }

  const members: MlgMhcMemberRecord[] = []
  for (const item of collected) {
    const employeeCode = asString(item.maNhanVien)
    const idNhanVien = asNumber(item.idNhanVien)
    if (!employeeCode || idNhanVien === undefined) continue
    let employee: JsonObject | undefined
    try {
      const detail = await mlgApiRequest(
        database,
        userId,
        `/nhan-vien/getMa/${encodeURIComponent(employeeCode)}`,
      )
      if (detail.response.ok) employee = asObject(detail.body?.result)
    } catch {
      employee = undefined
    }
    const fullName = asString(item.tenNhanVien) ?? asString(employee?.tenNhanVien) ?? employeeCode
    const avatarUrl = normalizeMlgImage(employee?.hinhAnh ?? item.hinhAnh)
    members.push({
      idNhanVien,
      employeeCode,
      fullName,
      ...(normalizeMlgDate(item.ngayVao) ? { joinedAt: normalizeMlgDate(item.ngayVao) } : {}),
      ...(normalizeMlgDate(item.ngayRa) ? { leftAt: normalizeMlgDate(item.ngayRa) } : {}),
      ...(asString(item.lyDoVao) ? { reasonIn: asString(item.lyDoVao) } : {}),
      ...(asString(item.lyDoRa) ? { reasonOut: asString(item.lyDoRa) } : {}),
      ...(asString(item.monTheThao) ? { sport: asString(item.monTheThao) } : {}),
      ...(asString(item.ghiChu) ? { notes: asString(item.ghiChu) } : {}),
      ...(asString(employee?.boPhan) ? { department: asString(employee?.boPhan) } : {}),
      ...(asString(employee?.chucVu) ? { jobTitle: asString(employee?.chucVu) } : {}),
      ...(asString(employee?.congTy) ? { company: asString(employee?.congTy) } : {}),
      ...(avatarUrl ? { avatarUrl } : {}),
    })
  }
  return members
}
