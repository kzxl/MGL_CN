export type CommunityPostKind = 'STORY' | 'RECAP' | 'CLUB' | 'APPRECIATION'

export interface CommunityComment {
  id: string
  authorName: string
  content: string
  createdAt: string
}

export interface CommunityPost {
  id: string
  kind: CommunityPostKind
  authorName: string
  authorDepartment: string
  authorUserId?: string
  authorAvatarUrl?: string
  createdAt: string
  title: string
  content: string
  imageUrl?: string
  mediaType?: 'IMAGE' | 'VIDEO'
  clubId?: string
  clubName?: string
  likeCount: number
  commentCount: number
  likedByCurrentUser: boolean
  comments: CommunityComment[]
}

export interface CreateCommunityPostInput {
  authorName: string
  authorDepartment: string
  authorUserId?: string
  authorAvatarUrl?: string
  title?: string
  kind?: CommunityPostKind
  clubId?: string | null
  content: string
  mediaUrl?: string
  mediaType?: 'IMAGE' | 'VIDEO'
}

export interface UpdateCommunityPostInput {
  title?: string
  kind?: CommunityPostKind
  clubId?: string | null
  content: string
  /** undefined giữ nguyên media, null gỡ media, chuỗi thay media mới. */
  mediaUrl?: string | null
}
