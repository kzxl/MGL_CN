import { apiRequest, isApiMode } from '@/lib/api-client'
import type {
  ClubChatMessage,
  ClubChatMessagesResponse,
  ClubChatRoom,
  DirectChatUser,
  DirectMessage,
  DirectMessagesResponse,
  DirectThread,
  SupportMessage,
  SupportMessagesResponse,
  SupportThread,
} from '@/features/chat/chat-types'

const ACCEPTED_IMAGE_TYPES = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/gif'])
const MAX_IMAGE_BYTES = 8 * 1024 * 1024

export async function getChatRooms(
  clubId?: string,
): Promise<{ rooms: ClubChatRoom[]; totalUnread: number }> {
  if (!isApiMode()) return { rooms: [], totalUnread: 0 }
  const suffix = clubId ? `?clubId=${encodeURIComponent(clubId)}` : ''
  const response = await apiRequest<{
    data: ClubChatRoom[]
    meta?: { totalUnread?: number }
  }>(`/chat/rooms${suffix}`)
  return {
    rooms: response.data,
    totalUnread: response.meta?.totalUnread ?? 0,
  }
}

export async function createClubChatRoom(
  clubId: string,
  input: { name: string; description?: string },
): Promise<ClubChatRoom> {
  const response = await apiRequest<{ data: ClubChatRoom }>(`/chat/clubs/${clubId}/rooms`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return response.data
}

export async function deleteClubChatRoom(roomId: string): Promise<void> {
  await apiRequest(`/chat/rooms/${roomId}`, { method: 'DELETE' })
}

export async function getChatMessages(roomId: string): Promise<ClubChatMessagesResponse> {
  const response = await apiRequest<{ data: ClubChatMessagesResponse }>(
    `/chat/rooms/${roomId}/messages`,
  )
  return response.data
}

export async function sendChatMessage(
  roomId: string,
  input: { content: string; imageUrl?: string | null },
): Promise<ClubChatMessage> {
  const response = await apiRequest<{ data: ClubChatMessage }>(`/chat/rooms/${roomId}/messages`, {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return response.data
}

export async function togglePinChatMessage(
  roomId: string,
  messageId: string,
): Promise<{ id: string; isPinned: boolean }> {
  const response = await apiRequest<{ data: { id: string; isPinned: boolean } }>(
    `/chat/rooms/${roomId}/messages/${messageId}/pin`,
    { method: 'PATCH' },
  )
  return response.data
}

export async function deleteChatMessage(roomId: string, messageId: string): Promise<void> {
  await apiRequest(`/chat/rooms/${roomId}/messages/${messageId}`, { method: 'DELETE' })
}

export async function uploadChatImage(file: File): Promise<string> {
  if (!ACCEPTED_IMAGE_TYPES.has(file.type))
    throw new Error('Chỉ hỗ trợ ảnh JPEG, PNG, WebP hoặc GIF động.')
  if (file.size > MAX_IMAGE_BYTES) throw new Error('Ảnh / GIF gửi trong chat tối đa 8 MB.')
  const form = new FormData()
  form.append('image', file)
  const response = await apiRequest<{ data: { url: string } }>('/chat/uploads/images', {
    method: 'POST',
    body: form,
  })
  return response.data.url
}

export async function getSupportThreads(): Promise<{
  threads: SupportThread[]
  totalUnread: number
  isAdminView: boolean
}> {
  if (!isApiMode()) return { threads: [], totalUnread: 0, isAdminView: false }
  const response = await apiRequest<{
    data: SupportThread[]
    meta?: { totalUnread?: number; isAdminView?: boolean }
  }>('/support/threads')
  return {
    threads: response.data,
    totalUnread: response.meta?.totalUnread ?? 0,
    isAdminView: Boolean(response.meta?.isAdminView),
  }
}

export async function getSupportMessages(threadId: string): Promise<SupportMessagesResponse> {
  const response = await apiRequest<{ data: SupportMessagesResponse }>(
    `/support/threads/${threadId}/messages`,
  )
  return response.data
}

export async function sendSupportMessage(
  threadId: string,
  input: { content: string; imageUrl?: string | null },
): Promise<SupportMessage> {
  const response = await apiRequest<{ data: SupportMessage }>(
    `/support/threads/${threadId}/messages`,
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  )
  return response.data
}

export async function updateSupportThreadStatus(
  threadId: string,
  status: 'OPEN' | 'RESOLVED',
): Promise<void> {
  await apiRequest(`/support/threads/${threadId}/status`, {
    method: 'PATCH',
    body: JSON.stringify({ status }),
  })
}

export async function searchDirectChatUsers(q: string): Promise<DirectChatUser[]> {
  if (!isApiMode()) return []
  const qs = q.trim() ? `?q=${encodeURIComponent(q.trim())}` : ''
  const response = await apiRequest<{ data: DirectChatUser[] }>(`/chat/direct/users${qs}`)
  return response.data
}

export async function getDirectThreads(): Promise<{
  threads: DirectThread[]
  totalUnread: number
}> {
  if (!isApiMode()) return { threads: [], totalUnread: 0 }
  const response = await apiRequest<{
    data: DirectThread[]
    meta?: { totalUnread?: number }
  }>('/chat/direct/threads')
  return {
    threads: response.data,
    totalUnread: response.meta?.totalUnread ?? 0,
  }
}

export async function startDirectThread(targetUserId: string): Promise<DirectThread> {
  const response = await apiRequest<{ data: DirectThread }>('/chat/direct/threads', {
    method: 'POST',
    body: JSON.stringify({ targetUserId }),
  })
  return response.data
}

export async function getDirectMessages(threadId: string): Promise<DirectMessagesResponse> {
  const response = await apiRequest<{ data: DirectMessagesResponse }>(
    `/chat/direct/threads/${threadId}/messages`,
  )
  return response.data
}

export async function sendDirectMessage(
  threadId: string,
  input: { content: string; imageUrl?: string | null },
): Promise<DirectMessage> {
  const response = await apiRequest<{ data: DirectMessage }>(
    `/chat/direct/threads/${threadId}/messages`,
    {
      method: 'POST',
      body: JSON.stringify(input),
    },
  )
  return response.data
}
