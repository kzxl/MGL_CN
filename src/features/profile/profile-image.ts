import type { ProfileImageKind } from './profile-service'

const MAX_SOURCE_BYTES = 8 * 1024 * 1024
const MAX_UPLOAD_BYTES = 5 * 1024 * 1024
const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])

const TARGETS: Record<ProfileImageKind, { width: number; height: number; quality: number }> = {
  avatar: { width: 512, height: 512, quality: 0.86 },
  cover: { width: 1600, height: 600, quality: 0.82 },
}

/** Cắt trung tâm và nén ảnh trước khi gửi để tránh upload file quá lớn. */
export async function prepareProfileImage(file: File, kind: ProfileImageKind): Promise<File> {
  if (!ACCEPTED_TYPES.has(file.type)) throw new Error('Chỉ hỗ trợ ảnh JPEG, PNG hoặc WebP.')
  if (file.size > MAX_SOURCE_BYTES) throw new Error('Ảnh gốc tối đa 8 MB.')

  if (typeof createImageBitmap !== 'function') {
    if (file.size <= MAX_UPLOAD_BYTES) return file
    throw new Error('Ảnh quá lớn. Vui lòng chọn ảnh nhỏ hơn 5 MB.')
  }

  let bitmap: ImageBitmap
  try {
    bitmap = await createImageBitmap(file)
  } catch {
    throw new Error('Không đọc được ảnh. Vui lòng chọn file JPEG, PNG hoặc WebP khác.')
  }

  try {
    const target = TARGETS[kind]
    const canvas = document.createElement('canvas')
    canvas.width = target.width
    canvas.height = target.height
    const context = canvas.getContext('2d')
    if (!context) throw new Error('Trình duyệt không hỗ trợ xử lý ảnh.')
    const scale = Math.max(target.width / bitmap.width, target.height / bitmap.height)
    const sourceWidth = target.width / scale
    const sourceHeight = target.height / scale
    const sourceX = (bitmap.width - sourceWidth) / 2
    const sourceY = (bitmap.height - sourceHeight) / 2
    context.drawImage(
      bitmap,
      sourceX,
      sourceY,
      sourceWidth,
      sourceHeight,
      0,
      0,
      target.width,
      target.height,
    )
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, 'image/jpeg', target.quality),
    )
    if (!blob) throw new Error('Không xử lý được ảnh. Vui lòng thử ảnh khác.')
    return new File([blob], `${kind}.jpg`, { type: 'image/jpeg' })
  } finally {
    bitmap.close()
  }
}
