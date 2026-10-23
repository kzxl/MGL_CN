import type { NextFunction, Request, Response } from 'express'
import jwt from 'jsonwebtoken'
import { createHash, randomBytes } from 'node:crypto'

export interface TokenUser {
  id: string
  employeeId: string
  roles: string[]
}
type RequestWithAuth = Request & { auth?: TokenUser }

const JWT_SECRET = process.env.JWT_SECRET ?? 'development-only-change-me'
export const REFRESH_COOKIE_NAME = 'mylan_refresh'
export const REFRESH_TOKEN_TTL_SECONDS = 7 * 24 * 60 * 60

export function signToken(user: TokenUser) {
  return jwt.sign({ ...user, tokenType: 'access' }, JWT_SECRET, {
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
export function requireAuth(request: Request, response: Response, next: NextFunction) {
  const token = request.headers.authorization?.replace(/^Bearer\s+/i, '')
  if (!token)
    return response.status(401).json({ error: 'AUTH_REQUIRED', message: 'Vui lòng đăng nhập.' })
  try {
    ;(request as RequestWithAuth).auth = jwt.verify(token, JWT_SECRET, {
      issuer: 'mylan-connect',
      audience: 'mylan-connect-web',
    }) as TokenUser
    next()
  } catch {
    return response
      .status(401)
      .json({ error: 'INVALID_TOKEN', message: 'Phiên đăng nhập không hợp lệ hoặc đã hết hạn.' })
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
