import type { ClubMemberRole } from '@/features/clubs/club-types'

export interface ChatRoomLastMessage {
  id: string
  senderName: string
  content: string
  hasImage: boolean
  createdAt: string
}

export interface ClubChatRoom {
  id: string
  clubId: string
  clubName: string
  clubCategory: string
  clubLogoUrl: string | null
  clubImageUrl: string | null
  memberCount: number
  name: string
  description: string | null
  isDefault: boolean
  canManage: boolean
  myClubRole: ClubMemberRole | null
  unreadCount: number
  createdAt: string
  lastMessage: ChatRoomLastMessage | null
}

export interface ClubChatMessage {
  id: string
  roomId: string
  clubId: string
  senderUserId: string
  senderName: string
  senderEmployeeId: string
  senderDepartment: string
  senderAvatarUrl: string | null
  senderClubRole: ClubMemberRole
  content: string
  imageUrl: string | null
  isPinned: boolean
  deletedAt: string | null
  createdAt: string
  isMine: boolean
}

export interface ClubChatMessagesResponse {
  room: {
    id: string
    clubId: string
    clubName: string
    clubLogoUrl: string | null
    memberCount: number
    name: string
    description: string | null
    isDefault: boolean
    canManage: boolean
    myClubRole: ClubMemberRole | null
  }
  messages: ClubChatMessage[]
}

export interface SupportThread {
  id: string
  userId: string
  employeeId: string
  employeeName: string
  department: string
  company: string
  avatarUrl: string | null
  status: 'OPEN' | 'RESOLVED'
  unreadCount: number
  createdAt: string
  updatedAt: string
  lastMessage: ChatRoomLastMessage | null
}

export interface SupportMessage {
  id: string
  threadId: string
  senderUserId: string
  senderIsAdmin: boolean
  senderName: string
  senderDepartment: string
  senderAvatarUrl: string | null
  content: string
  imageUrl: string | null
  createdAt: string
  isMine: boolean
}

export interface SupportMessagesResponse {
  thread: {
    id: string
    userId: string
    employeeId: string
    employeeName: string
    department: string
    company: string
    avatarUrl: string | null
    status: 'OPEN' | 'RESOLVED'
    canManage: boolean
  }
  messages: SupportMessage[]
}

export interface DirectChatUser {
  id: string
  employeeId: string
  fullName: string
  department: string
  company: string
  avatarUrl: string | null
  sharedClubName?: string | null
}

export interface DirectThread {
  id: string
  partnerId: string
  partnerEmployeeId: string
  partnerName: string
  partnerDepartment: string
  partnerCompany: string
  partnerAvatarUrl: string | null
  unreadCount: number
  createdAt: string
  updatedAt: string
  lastMessage: ChatRoomLastMessage | null
}

export interface DirectMessage {
  id: string
  threadId: string
  senderUserId: string
  senderName: string
  senderDepartment: string
  senderAvatarUrl: string | null
  content: string
  imageUrl: string | null
  createdAt: string
  isMine: boolean
}

export interface DirectMessagesResponse {
  thread: {
    id: string
    partnerId: string
    partnerEmployeeId: string
    partnerName: string
    partnerDepartment: string
    partnerCompany: string
    partnerAvatarUrl: string | null
  }
  messages: DirectMessage[]
}
