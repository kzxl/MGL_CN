import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import { useAuth } from '@/features/auth/AuthContext'
import { isApiMode } from '@/lib/api-client'
import {
  createClubChatRoom,
  deleteChatMessage,
  deleteClubChatRoom,
  getChatMessages,
  getChatRooms,
  getDirectMessages,
  getDirectThreads,
  getSupportMessages,
  getSupportThreads,
  searchDirectChatUsers,
  sendChatMessage,
  sendDirectMessage,
  sendSupportMessage,
  startDirectThread,
  togglePinChatMessage,
  updateSupportThreadStatus,
} from './chat-service'

export const chatKeys = {
  all: ['club-chat'] as const,
  rooms: (clubId?: string) => ['club-chat', 'rooms', clubId ?? 'all'] as const,
  messages: (roomId: string) => ['club-chat', 'messages', roomId] as const,
  supportAll: ['support-chat'] as const,
  supportThreads: () => ['support-chat', 'threads'] as const,
  supportMessages: (threadId: string) => ['support-chat', 'messages', threadId] as const,
  directAll: ['direct-chat'] as const,
  directUsers: (q: string) => ['direct-chat', 'users', q] as const,
  directThreads: () => ['direct-chat', 'threads'] as const,
  directMessages: (threadId: string) => ['direct-chat', 'messages', threadId] as const,
}

export function useChatRooms(clubId?: string) {
  const { user } = useAuth()
  return useQuery({
    queryKey: chatKeys.rooms(clubId),
    queryFn: () => getChatRooms(clubId),
    enabled: Boolean(user) && isApiMode(),
    refetchInterval: 8_000,
    staleTime: 3_000,
  })
}

export function useChatMessages(roomId: string | null) {
  const { user } = useAuth()
  return useQuery({
    queryKey: chatKeys.messages(roomId ?? ''),
    queryFn: () => getChatMessages(roomId ?? ''),
    enabled: Boolean(user && roomId) && isApiMode(),
    refetchInterval: 3_000,
  })
}

export function useCreateClubChatRoom() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: ({
      clubId,
      name,
      description,
    }: {
      clubId: string
      name: string
      description?: string
    }) => createClubChatRoom(clubId, { name, description }),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: chatKeys.all })
    },
  })
}

export function useDeleteClubChatRoom() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (roomId: string) => deleteClubChatRoom(roomId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: chatKeys.all })
    },
  })
}

export function useSendChatMessage(roomId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { content: string; imageUrl?: string | null }) =>
      sendChatMessage(roomId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: chatKeys.messages(roomId) })
      void queryClient.invalidateQueries({ queryKey: chatKeys.rooms() })
    },
  })
}

export function useTogglePinChatMessage(roomId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (messageId: string) => togglePinChatMessage(roomId, messageId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: chatKeys.messages(roomId) })
    },
  })
}

export function useDeleteChatMessage(roomId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (messageId: string) => deleteChatMessage(roomId, messageId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: chatKeys.messages(roomId) })
      void queryClient.invalidateQueries({ queryKey: chatKeys.rooms() })
    },
  })
}

export function useSupportThreads() {
  const { user } = useAuth()
  return useQuery({
    queryKey: chatKeys.supportThreads(),
    queryFn: getSupportThreads,
    enabled: Boolean(user) && isApiMode(),
    refetchInterval: 8_000,
    staleTime: 3_000,
  })
}

export function useSupportMessages(threadId: string | null) {
  const { user } = useAuth()
  return useQuery({
    queryKey: chatKeys.supportMessages(threadId ?? ''),
    queryFn: () => getSupportMessages(threadId ?? ''),
    enabled: Boolean(user && threadId) && isApiMode(),
    refetchInterval: 3_000,
  })
}

export function useSendSupportMessage(threadId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { content: string; imageUrl?: string | null }) =>
      sendSupportMessage(threadId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: chatKeys.supportMessages(threadId) })
      void queryClient.invalidateQueries({ queryKey: chatKeys.supportThreads() })
    },
  })
}

export function useUpdateSupportThreadStatus(threadId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (status: 'OPEN' | 'RESOLVED') => updateSupportThreadStatus(threadId, status),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: chatKeys.supportMessages(threadId) })
      void queryClient.invalidateQueries({ queryKey: chatKeys.supportThreads() })
    },
  })
}

export function useDirectChatUsers(q: string, enabled = true) {
  const { user } = useAuth()
  return useQuery({
    queryKey: chatKeys.directUsers(q),
    queryFn: () => searchDirectChatUsers(q),
    enabled: Boolean(user) && isApiMode() && enabled,
    staleTime: 10_000,
  })
}

export function useDirectThreads() {
  const { user } = useAuth()
  return useQuery({
    queryKey: chatKeys.directThreads(),
    queryFn: getDirectThreads,
    enabled: Boolean(user) && isApiMode(),
    refetchInterval: 8_000,
    staleTime: 3_000,
  })
}

export function useStartDirectThread() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (targetUserId: string) => startDirectThread(targetUserId),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: chatKeys.directThreads() })
    },
  })
}

export function useDirectMessages(threadId: string | null) {
  const { user } = useAuth()
  return useQuery({
    queryKey: chatKeys.directMessages(threadId ?? ''),
    queryFn: () => getDirectMessages(threadId ?? ''),
    enabled: Boolean(user && threadId) && isApiMode(),
    refetchInterval: 3_000,
  })
}

export function useSendDirectMessage(threadId: string) {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: { content: string; imageUrl?: string | null }) =>
      sendDirectMessage(threadId, input),
    onSuccess: () => {
      void queryClient.invalidateQueries({ queryKey: chatKeys.directMessages(threadId) })
      void queryClient.invalidateQueries({ queryKey: chatKeys.directThreads() })
    },
  })
}
