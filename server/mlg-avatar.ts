import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'

const MAX_IMAGE_BYTES = 512 * 1024

function sniffMime(bytes: Buffer): string | undefined {
  if (bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return 'image/jpeg'
  if (bytes.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10])))
    return 'image/png'
  if (bytes.subarray(0, 4).toString() === 'RIFF' && bytes.subarray(8, 12).toString() === 'WEBP')
    return 'image/webp'
  if (bytes.subarray(0, 6).toString() === 'GIF87a' || bytes.subarray(0, 6).toString() === 'GIF89a')
    return 'image/gif'
  return undefined
}

function mimeToExt(mime: string): string {
  if (mime === 'image/png') return 'png'
  if (mime === 'image/webp') return 'webp'
  if (mime === 'image/gif') return 'gif'
  return 'jpg'
}

export function decodeMlgImageBytes(value: unknown): { bytes: Buffer; mime: string; ext: string } | undefined {
  if (typeof value !== 'string') return undefined
  const raw = value.trim()
  if (!raw || raw.length > 700_000) return undefined

  const dataUrlMatch = raw.match(/^data:(image\/(?:jpeg|png|webp|gif));base64,(.+)$/i)
  if (dataUrlMatch) {
    const bytes = Buffer.from(dataUrlMatch[2], 'base64')
    if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) return undefined
    const mime = sniffMime(bytes) ?? dataUrlMatch[1].toLowerCase()
    return { bytes, mime, ext: mimeToExt(mime) }
  }

  const hex = raw.replace(/^0x/i, '').replace(/\s+/g, '')
  if (
    /^[0-9a-f]+$/i.test(hex) &&
    hex.length % 2 === 0 &&
    /^(ffd8|89504e47|52494646|47494638)/i.test(hex)
  ) {
    const bytes = Buffer.from(hex, 'hex')
    if (bytes.length > 0 && bytes.length <= MAX_IMAGE_BYTES) {
      const mime = sniffMime(bytes)
      if (mime) return { bytes, mime, ext: mimeToExt(mime) }
    }
  }

  const b64Bytes = Buffer.from(raw.replace(/\s+/g, ''), 'base64')
  if (b64Bytes.length > 0 && b64Bytes.length <= MAX_IMAGE_BYTES) {
    const mime = sniffMime(b64Bytes)
    if (mime) return { bytes: b64Bytes, mime, ext: mimeToExt(mime) }
  }
  return undefined
}

/** Lưu ảnh nhân viên MLG ra file tĩnh `/uploads/avatars/<CODE>.<ext>` để không làm nặng DB. */
export function saveMlgAvatarFile(
  uploadDirectory: string,
  employeeCode: string,
  rawImage: unknown,
): string | undefined {
  const decoded = decodeMlgImageBytes(rawImage)
  if (!decoded) return undefined
  const safeCode = employeeCode.trim().toUpperCase().replace(/[^A-Z0-9_-]/g, '')
  if (!safeCode) return undefined
  const avatarsDir = path.join(uploadDirectory, 'avatars')
  mkdirSync(avatarsDir, { recursive: true })
  const filename = `${safeCode}.${decoded.ext}`
  writeFileSync(path.join(avatarsDir, filename), decoded.bytes)
  return `/uploads/avatars/${filename}`
}

function toDataUrl(bytes: Buffer): string | undefined {
  if (bytes.length === 0 || bytes.length > MAX_IMAGE_BYTES) return undefined
  const mime = sniffMime(bytes)
  return mime ? `data:${mime};base64,${bytes.toString('base64')}` : undefined
}

/**
 * MLG auth trả `hinhAnh` dạng hex (0xFFD8...), mlgapi trả base64.
 * Chuẩn hóa cả hai về data URL an toàn để trình duyệt hiển thị trực tiếp.
 */
export function normalizeMlgImage(value: unknown): string | undefined {
  if (typeof value !== 'string') return undefined
  const raw = value.trim()
  if (!raw || raw.length > 700_000) return undefined
  if (/^data:image\/(jpeg|png|webp|gif);base64,/i.test(raw)) return raw
  if (/^https?:\/\//i.test(raw)) return raw

  const hex = raw.replace(/^0x/i, '').replace(/\s+/g, '')
  if (
    /^[0-9a-f]+$/i.test(hex) &&
    hex.length % 2 === 0 &&
    /^(ffd8|89504e47|52494646|47494638)/i.test(hex)
  ) {
    const hexDataUrl = toDataUrl(Buffer.from(hex, 'hex'))
    if (hexDataUrl) return hexDataUrl
  }

  return toDataUrl(Buffer.from(raw.replace(/\s+/g, ''), 'base64'))
}
