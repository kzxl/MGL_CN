import { apiRequest } from '@/lib/api-client'

export const ENTITY_IMAGE_ACCEPT = 'image/jpeg,image/png,image/webp'
const ACCEPTED_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp'])
const MAX_BYTES = 5 * 1024 * 1024

/** Upload ảnh bìa dùng chung cho sự kiện, CLB và giải đấu. */
export async function uploadEntityImage(file: File): Promise<string> {
  if (!ACCEPTED_TYPES.has(file.type)) throw new Error('Chỉ hỗ trợ ảnh JPEG, PNG hoặc WebP.')
  if (file.size > MAX_BYTES) throw new Error('Ảnh tối đa 5 MB.')
  const form = new FormData()
  form.append('image', file)
  const response = await apiRequest<{ data: { url: string } }>('/admin/uploads/images', {
    method: 'POST',
    body: form,
  })
  return response.data.url
}
