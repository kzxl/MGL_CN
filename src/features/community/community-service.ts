import { COMMUNITY_POSTS } from '@/features/community/mock-community-data'
import type {
  CommunityPost,
  CommunityPostKind,
  CreateCommunityPostInput,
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

export interface CommunityService {
  getPosts(kind?: CommunityPostKind): Promise<CommunityPost[]>
  createPost(input: CreateCommunityPostInput): Promise<CommunityPost>
  toggleLike(postId: string): Promise<CommunityPost>
  addComment(postId: string, authorName: string, content: string): Promise<CommunityPost>
}

const mockCommunityService: CommunityService = {
  async getPosts(kind) {
    await delay()
    const posts = loadPosts().sort((a, b) => b.createdAt.localeCompare(a.createdAt))
    return kind ? posts.filter((post) => post.kind === kind) : posts
  },
  async createPost(input) {
    await delay()
    const post: CommunityPost = {
      id: `post-${Date.now()}`,
      kind: 'STORY',
      authorName: input.authorName,
      authorDepartment: input.authorDepartment,
      createdAt: new Date().toISOString(),
      title: 'Chia sẻ từ đồng nghiệp',
      content: input.content.trim(),
      likeCount: 0,
      commentCount: 0,
      likedByCurrentUser: false,
      comments: [],
    }
    savePosts([post, ...loadPosts()])
    return post
  },
  async toggleLike(postId) {
    await delay()
    let updated: CommunityPost | undefined
    const posts = loadPosts().map((post) => {
      if (post.id !== postId) return post
      updated = {
        ...post,
        likedByCurrentUser: !post.likedByCurrentUser,
        likeCount: post.likeCount + (post.likedByCurrentUser ? -1 : 1),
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
}

interface ApiPost {
  id: string
  kind: CommunityPostKind
  author_name: string
  author_department: string
  created_at: string
  title: string
  content: string
  image_url?: string
  club_id?: string
  club_name?: string
  like_count: number
  comment_count: number
  liked_by_current_user: number
  comments: Array<{ id: string; author_name: string; content: string; created_at: string }>
}
function mapPost(item: ApiPost): CommunityPost {
  return {
    id: item.id,
    kind: item.kind,
    authorName: item.author_name,
    authorDepartment: item.author_department,
    createdAt: item.created_at,
    title: item.title,
    content: item.content,
    imageUrl: item.image_url,
    clubId: item.club_id,
    clubName: item.club_name,
    likeCount: item.like_count,
    commentCount: item.comment_count,
    likedByCurrentUser: Boolean(item.liked_by_current_user),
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
    return kind ? posts.filter((post) => post.kind === kind) : posts
  },
  async createPost(input) {
    await apiRequest('/community/posts', { method: 'POST', body: JSON.stringify(input) })
    const posts = await this.getPosts()
    const post = posts[0]
    if (!post) throw new Error('Không tìm thấy bài viết vừa tạo.')
    return post
  },
  async toggleLike(postId) {
    await apiRequest(`/community/posts/${postId}/like`, { method: 'POST' })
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
}
export const communityService: CommunityService = isApiMode()
  ? apiCommunityService
  : mockCommunityService

export function clearCommunityStorage(): void {
  localStorage.removeItem(STORAGE_KEY)
}
