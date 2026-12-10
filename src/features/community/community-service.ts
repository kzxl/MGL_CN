import { COMMUNITY_POSTS } from '@/features/community/mock-community-data'
import type {
  CommunityPost,
  CommunityPostKind,
  CommunityReaction,
  CreateCommunityPostInput,
  UpdateCommunityPostInput,
} from '@/features/community/community-types'
import { apiRequest, isApiMode } from '@/lib/api-client'

const STORAGE_KEY = 'mylan-connect:community-posts:v1'

function cloneSeed(): CommunityPost[] {
  return structuredClone(COMMUNITY_POSTS)
}

function loadPosts(): CommunityPost[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    return raw ? (JSON.parse(raw) as CommunityPost[]) : cloneSeed()
  } catch {
    return cloneSeed()
  }
}

function savePosts(posts: CommunityPost[]): void {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(posts))
}

function delay(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 120))
}

function inferMediaType(url: string | null | undefined): 'IMAGE' | 'VIDEO' | undefined {
  if (!url) return undefined
  return /\.(mp4|webm|mov)(?:$|\?)/i.test(url) ? 'VIDEO' : 'IMAGE'
}

const STANDARD_POST_KINDS = new Set(['STORY', 'RECAP', 'CLUB', 'APPRECIATION'])

function filterPostsByKind(posts: CommunityPost[], kind?: CommunityPostKind): CommunityPost[] {
  if (!kind) return posts
  if (kind === 'CLUB') return posts.filter((post) => post.kind === 'CLUB' || Boolean(post.clubId))
  if (kind === 'OTHER') return posts.filter((post) => !STANDARD_POST_KINDS.has(post.kind))
  return posts.filter((post) => post.kind === kind)
}

export interface CommunityService {
  getPosts(kind?: CommunityPostKind): Promise<CommunityPost[]>
  createPost(input: CreateCommunityPostInput): Promise<CommunityPost>
  updatePost(postId: string, input: UpdateCommunityPostInput): Promise<CommunityPost>
  toggleLike(postId: string, reaction?: CommunityReaction): Promise<CommunityPost>
  addComment(postId: string, authorName: string, content: string): Promise<CommunityPost>
  deletePost(postId: string): Promise<void>
}

const mockCommunityService: CommunityService = {
  async getPosts(kind) {
    await delay()
    const posts = loadPosts().sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    return filterPostsByKind(posts, kind)
  },
  async createPost(input) {
    await delay()
    const post: CommunityPost = {
      id: `post-${Date.now()}`,
      kind: input.kind ?? (input.clubId ? 'CLUB' : 'STORY'),
      authorName: input.authorName,
      authorDepartment: input.authorDepartment,
      ...(input.authorUserId ? { authorUserId: input.authorUserId } : {}),
      ...(input.authorAvatarUrl ? { authorAvatarUrl: input.authorAvatarUrl } : {}),
      createdAt: new Date().toISOString(),
      title: input.title?.trim() || 'Chia sẻ từ đồng nghiệp',
      content: input.content.trim(),
      imageUrl: input.mediaUrl,
      mediaType: input.mediaType,
      likeCount: 0,
      commentCount: 0,
      likedByCurrentUser: false,
      comments: [],
    }
    savePosts([post, ...loadPosts()])
    return post
  },
  async updatePost(postId, input) {
    await delay()
    let updated: CommunityPost | undefined
    const posts = loadPosts().map((post) => {
      if (post.id !== postId) return post
      const next: CommunityPost = {
        ...post,
        content: input.content.trim(),
        ...(input.title !== undefined ? { title: input.title.trim() || post.title } : {}),
        ...(input.kind !== undefined ? { kind: input.kind } : {}),
      }
      if (input.mediaUrl !== undefined) {
        if (input.mediaUrl) {
          next.imageUrl = input.mediaUrl
          next.mediaType = inferMediaType(input.mediaUrl)
        } else {
          delete next.imageUrl
          delete next.mediaType
        }
      }
      updated = next
      return next
    })
    if (!updated) throw new Error('Không tìm thấy bài viết.')
    savePosts(posts)
    return updated
  },
  async toggleLike(postId, reaction) {
    await delay()
    let updated: CommunityPost | undefined
    const posts = loadPosts().map((post) => {
      if (post.id !== postId) return post
      const current = post.myReaction ?? (post.likedByCurrentUser ? 'LOVE' : null)
      const next =
        current && (!reaction || reaction === current) ? null : (reaction ?? 'LOVE')
      const delta = !current && next ? 1 : current && !next ? -1 : 0
      updated = {
        ...post,
        likedByCurrentUser: Boolean(next),
        myReaction: next,
        likeCount: Math.max(0, post.likeCount + delta),
      }
      return updated
    })
    if (!updated) throw new Error('Không tìm thấy bài viết.')
    savePosts(posts)
    return updated
  },
  async addComment(postId, authorName, content) {
    await delay()
    let updated: CommunityPost | undefined
    const posts = loadPosts().map((post) => {
      if (post.id !== postId) return post
      updated = {
        ...post,
        commentCount: post.commentCount + 1,
        comments: [
          ...post.comments,
          {
            id: `comment-${Date.now()}`,
            authorName,
            content: content.trim(),
            createdAt: new Date().toISOString(),
          },
        ],
      }
      return updated
    })
    if (!updated) throw new Error('Không tìm thấy bài viết.')
    savePosts(posts)
    return updated
  },
  async deletePost(postId) {
    await delay()
    savePosts(loadPosts().filter((post) => post.id !== postId))
  },
}

interface ApiPost {
  id: string
  kind: CommunityPostKind
  author_name: string
  author_department: string
  author_user_id?: string | null
  author_avatar_url?: string | null
  created_at: string
  title: string
  content: string
  image_url?: string
  club_id?: string
  club_name?: string
  like_count: number
  comment_count: number
  liked_by_current_user: number
  my_reaction?: CommunityReaction | null
  reactions?: Partial<Record<CommunityReaction, number>>
  comments: Array<{ id: string; author_name: string; content: string; created_at: string }>
}
function mapPost(item: ApiPost): CommunityPost {
  return {
    id: item.id,
    kind: item.kind,
    authorName: item.author_name,
    authorDepartment: item.author_department,
    ...(item.author_user_id ? { authorUserId: item.author_user_id } : {}),
    ...(item.author_avatar_url ? { authorAvatarUrl: item.author_avatar_url } : {}),
    createdAt: item.created_at,
    title: item.title,
    content: item.content,
    imageUrl: item.image_url,
    mediaType: inferMediaType(item.image_url),
    clubId: item.club_id,
    clubName: item.club_name,
    likeCount: item.like_count,
    commentCount: item.comment_count,
    likedByCurrentUser: Boolean(item.liked_by_current_user),
    myReaction: item.my_reaction ?? (item.liked_by_current_user ? 'LOVE' : null),
    reactions: item.reactions ?? {},
    comments: item.comments.map((comment) => ({
      id: comment.id,
      authorName: comment.author_name,
      content: comment.content,
      createdAt: comment.created_at,
    })),
  }
}
const apiCommunityService: CommunityService = {
  async getPosts(kind) {
    const response = await apiRequest<{ data: ApiPost[] }>('/community/posts')
    const posts = response.data.map(mapPost)
    return filterPostsByKind(posts, kind)
  },
  async createPost(input) {
    await apiRequest('/community/posts', { method: 'POST', body: JSON.stringify(input) })
    const posts = await this.getPosts()
    const post = posts[0]
    if (!post) throw new Error('Không tìm thấy bài viết vừa tạo.')
    return post
  },
  async updatePost(postId, input) {
    await apiRequest(`/community/posts/${postId}`, {
      method: 'PATCH',
      body: JSON.stringify(input),
    })
    const post = (await this.getPosts()).find((item) => item.id === postId)
    if (!post) throw new Error('Không tìm thấy bài viết.')
    return post
  },
  async toggleLike(postId, reaction) {
    await apiRequest(`/community/posts/${postId}/like`, {
      method: 'POST',
      body: JSON.stringify(reaction ? { reaction } : {}),
    })
    const post = (await this.getPosts()).find((item) => item.id === postId)
    if (!post) throw new Error('Không tìm thấy bài viết.')
    return post
  },
  async addComment(postId, authorName, content) {
    await apiRequest(`/community/posts/${postId}/comments`, {
      method: 'POST',
      body: JSON.stringify({ authorName, content }),
    })
    const post = (await this.getPosts()).find((item) => item.id === postId)
    if (!post) throw new Error('Không tìm thấy bài viết.')
    return post
  },
  async deletePost(postId) {
    await apiRequest(`/community/posts/${postId}`, { method: 'DELETE' })
  },
}
export const communityService: CommunityService = isApiMode()
  ? apiCommunityService
  : mockCommunityService

export interface UploadedCommunityMedia {
  url: string
  mediaType: 'IMAGE' | 'VIDEO'
}

/** Upload ảnh/video bài viết; trả URL để gắn vào post. */
export async function uploadCommunityMedia(file: File): Promise<UploadedCommunityMedia> {
  const mediaType: UploadedCommunityMedia['mediaType'] = file.type.startsWith('video/')
    ? 'VIDEO'
    : 'IMAGE'
  if (!isApiMode()) return { url: URL.createObjectURL(file), mediaType }
  const form = new FormData()
  form.append('media', file)
  const response = await apiRequest<{ data: UploadedCommunityMedia }>('/community/uploads', {
    method: 'POST',
    body: form,
  })
  return response.data
}

export function clearCommunityStorage(): void {
  localStorage.removeItem(STORAGE_KEY)
}
