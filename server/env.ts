import { existsSync } from 'node:fs'
import { loadEnvFile } from 'node:process'

// Nạp .env trước khi các module đọc biến môi trường ở cấp module (JWT_SECRET, DB...).
if (existsSync('.env')) loadEnvFile('.env')

const PLACEHOLDER_SECRETS = new Set([
  'development-only-change-me',
  'replace-with-a-long-random-secret',
])

function requireStrongSecret(name: string, minimumLength = 32) {
  const value = process.env[name]
  if (!value || value.length < minimumLength || PLACEHOLDER_SECRETS.has(value))
    throw new Error(
      `${name} phải được cấu hình với tối thiểu ${minimumLength} ký tự và không dùng giá trị mặc định.`,
    )
}

/**
 * Kiểm tra cấu hình bảo mật bắt buộc lúc khởi động. Không tự chạy khi import để test
 * có thể điều khiển biến môi trường; server/index.ts gọi trước khi tạo app.
 */
export function assertValidServerEnv() {
  requireStrongSecret('JWT_SECRET')
  if (
    process.env.ALLOW_MOCK_LOGIN === 'true' &&
    !['development', 'test'].includes(process.env.NODE_ENV ?? '')
  )
    throw new Error(
      'ALLOW_MOCK_LOGIN chỉ được bật khi NODE_ENV là development hoặc test; production phải dùng SSO thật.',
    )
  if (process.env.NODE_ENV === 'production') requireStrongSecret('MLG_TOKEN_ENCRYPTION_KEY')
}
