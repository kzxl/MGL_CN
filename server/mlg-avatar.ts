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
