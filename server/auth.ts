import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { createHash, randomBytes } from 'node:crypto'

import type { AppDatabase } from './data-store.js'

export interface TokenUser {
  id: string
  employeeId: string
  roles: string[]
}
type RequestWithAuth = Request & { auth?: TokenUser }

let authDatabase: AppDatabase | undefined

/** createApp gọi hàm này để requireAuth đọc role hiện tại từ DB, không tin JWT cũ. */
export function configureAuthDatabase(database: AppDatabase) {
  authDatabase = database
}

const JWT_SECRET_PLACEHOLDERS = new Set([
  'development-only-change-me',
  'replace-with-a-long-random-secret',
])
/** Secret ký JWT phải được cấu hình tường minh; không dùng giá trị mặc định công khai. */
export function jwtSecret() {
  const secret = process.env.JWT_SECRET
  if (!secret || secret.length < 32 || JWT_SECRET_PLACEHOLDERS.has(secret))
    throw new Error(
      'JWT_SECRET phải được cấu hình với tối thiểu 32 ký tự và không dùng giá trị mặc định.',
    )
  return secret
}
export const REFRESH_COOKIE_NAME = 'mylan_refresh'
export const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60

export function signToken(user: TokenUser) {
  return jwt.sign({ ...user, tokenType: 'access' }, jwtSecret(), {
    expiresIn: '15m',
    issuer: 'mylan-connect',
    audience: 'mylan-connect-web',
  })
}

export function createRefreshToken() {
  const token = randomBytes(48).toString('base64url')
  return { token, hash: hashRefreshToken(token) }
}

export function hashRefreshToken(token: string) {
  return createHash('sha256').update(token).digest('hex')
}
export async function requireAuth(request: Request, response: Response, next: NextFunction) {
  const token = request.headers.authorization?.replace(/^Bearer\s+/i, '')
  if (!token)
    return response.status(401).json({ error: 'AUTH_REQUIRED', message: 'Vui lòng đăng nhập.' })
  let payload: TokenUser
  try {
    payload = jwt.verify(token, jwtSecret(), {
      issuer: 'mylan-connect',
      audience: 'mylan-connect-web',
    }) as TokenUser
  } catch {
    return response
      .status(401)
      .json({ error: 'INVALID_TOKEN', message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' })
  }
  try {
    if (!authDatabase) throw new Error('Auth chưa được cấu hình database.')
    // Đọc role hiện tại mỗi request để việc thu hồi quyền có hiệu lực ngay,
    // không chờ access token hết hạn hay người dùng đăng nhập lại.
    const user = await authDatabase.get<{ roles: string }>('SELECT roles FROM users WHERE id=?', [
      payload.id,
    ])
    if (!user)
      return response
        .status(401)
        .json({ error: 'INVALID_TOKEN', message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' })
    let roles: string[] = []
    try {
      const parsed = JSON.parse(String(user.roles)) as unknown
      if (Array.isArray(parsed))
        roles = parsed.filter((role): role is string => typeof role === 'string')
    } catch {
      roles = []
    }
    ;(request as RequestWithAuth).auth = { ...payload, roles }
    next()
  } catch (error) {
    next(error)
  }
}
export function requireRole(...roles: string[]) {
  return (request: Request, response: Response, next: NextFunction) => {
    if (!(request as RequestWithAuth).auth?.roles.some((role) => roles.includes(role)))
      return response
        .status(403)
        .json({ error: 'FORBIDDEN', message: 'Bạn không có quyền thực hiện thao tác này.' })
    next()
  }
}

export function getAuth(request: Request): TokenUser {
  const auth = (request as RequestWithAuth).auth
  if (!auth) throw new Error('Auth middleware chưa được áp dụng.')
  return auth
}
