import { apiRequest } from '@/lib/api-client'

export type ProfileImageKind = 'avatar' | 'cover'

export async function uploadProfileImage(kind: ProfileImageKind, file: File): Promise<string> {
  const form = new FormData()
  form.append('image', file)
  const response = await apiRequest<{ data: { url: string } }>(`/me/${kind}`, {
    method: 'POST',
    body: form,
  })
  return response.data.url
}

export async function deleteProfileImage(kind: ProfileImageKind): Promise<void> {
  await apiRequest<void>(`/me/${kind}`, { method: 'DELETE' })
}
