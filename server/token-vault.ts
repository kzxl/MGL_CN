import { createCipheriv, createDecipheriv, createHash, randomBytes } from 'node:crypto'

const VERSION = 'v1'
const IV_BYTES = 12

function encryptionKey(secret: string) {
  return createHash('sha256').update(secret).digest()
}

/**
 * Khóa mã hóa token MLG: ưu tiên MLG_TOKEN_ENCRYPTION_KEY, chỉ fallback JWT_SECRET ngoài
 * production. decryptToken thử lần lượt để đọc được token cũ đã mã hóa bằng JWT_SECRET.
 */
function encryptionSecrets() {
  const dedicated = process.env.MLG_TOKEN_ENCRYPTION_KEY
  const legacy = process.env.JWT_SECRET
  const primary =
    dedicated || (process.env.NODE_ENV !== 'production' ? legacy : undefined) || undefined
  return { primary, candidates: [...new Set([dedicated, legacy].filter(Boolean))] as string[] }
}

/** Mã hóa token MLG trước khi lưu DB. Không log giá trị token ở bất kỳ đâu. */
export function encryptToken(value: string): string {
  const { primary } = encryptionSecrets()
  if (!primary)
    throw new Error(
      'MLG_TOKEN_ENCRYPTION_KEY phải được cấu hình để mã hóa token MLG (production bắt buộc).',
    )
  const iv = randomBytes(IV_BYTES)
  const cipher = createCipheriv('aes-256-gcm', encryptionKey(primary), iv)
  const encrypted = Buffer.concat([cipher.update(value, 'utf8'), cipher.final()])
  return [
    VERSION,
    iv.toString('base64url'),
    cipher.getAuthTag().toString('base64url'),
    encrypted.toString('base64url'),
  ].join('.')
}

export function decryptToken(value: string | null | undefined): string | undefined {
  if (!value) return undefined
  const [version, ivValue, tagValue, dataValue] = value.split('.')
  if (version !== VERSION || !ivValue || !tagValue || !dataValue) return undefined
  for (const secret of encryptionSecrets().candidates) {
    try {
      const decipher = createDecipheriv(
        'aes-256-gcm',
        encryptionKey(secret),
        Buffer.from(ivValue, 'base64url'),
      )
      decipher.setAuthTag(Buffer.from(tagValue, 'base64url'))
      return Buffer.concat([
        decipher.update(Buffer.from(dataValue, 'base64url')),
        decipher.final(),
      ]).toString('utf8')
    } catch {
      // Thử khóa tiếp theo để đọc token mã hóa trước khi tách MLG_TOKEN_ENCRYPTION_KEY.
    }
  }
  return undefined
}
