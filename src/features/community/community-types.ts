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
  content: string
  mediaUrl?: string
  mediaType?: 'IMAGE' | 'VIDEO'
}
