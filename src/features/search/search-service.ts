import { CLUBS } from '@/features/clubs/mock-clubs-data'
import { COMMUNITY_POSTS } from '@/features/community/mock-community-data'
import { MOCK_EVENTS } from '@/features/events/mock-events-data'
import { apiRequest, isApiMode } from '@/lib/api-client'

export interface SearchEvent {
  id: string
  title: string
  description: string
  locationName: string
  imageUrl: string
  startAt: string
  category: string
}

export interface SearchClub {
  id: string
  name: string
  description: string
  memberCount: number
  category: string
}

export interface SearchPost {
  id: string
  title: string
  content: string
  authorName: string
  createdAt: string
}

export interface SearchPerson {
  id: string
  employeeId: string
  name: string
  role: string
  department: string
  avatarUrl?: string
}

export interface SearchResults {
  events: SearchEvent[]
  clubs: SearchClub[]
  posts: SearchPost[]
  people: SearchPerson[]
}

export const EMPTY_SEARCH_RESULTS: SearchResults = {
  events: [],
  clubs: [],
  posts: [],
  people: [],
}

const MOCK_PEOPLE: SearchPerson[] = [
  {
    id: 'ML-2020-042',
    employeeId: 'ML-2020-042',
    name: 'Nguyễn Hoàng Phúc',
    role: 'Đội trưởng CLB Cầu lông',
    department: 'Khối Thiết bị Điện tử',
  },
  {
    id: 'ML-2018-019',
    employeeId: 'ML-2018-019',
    name: 'Trần Mai Phương',
    role: 'Vô địch Đơn nữ 2025',
    department: 'R&D Vật liệu',
  },
  {
    id: 'ML-2019-077',
    employeeId: 'ML-2019-077',
    name: 'Lê Hữu Nghĩa',
    role: 'Tổ trưởng Tổ Thể thao',
    department: 'Vận hành Kho Thông minh',
  },
]

function includesQuery(query: string, values: string[]): boolean {
  return !query || values.join(' ').toLocaleLowerCase('vi').includes(query)
}

export function mockSearch(query: string): SearchResults {
  const normalized = query.trim().toLocaleLowerCase('vi')
  return {
    events: MOCK_EVENTS.filter((event) =>
      includesQuery(normalized, [
        event.title,
        event.shortDescription,
        event.locationName,
        ...event.tags,
      ]),
    ).map((event) => ({
      id: event.id,
      title: event.title,
      description: event.shortDescription,
      locationName: event.locationName,
      imageUrl: event.imageUrl,
      startAt: event.startAt,
      category: event.category,
    })),
    clubs: CLUBS.filter((club) =>
      includesQuery(normalized, [club.name, club.tagline, club.description, ...club.tags]),
    ).map((club) => ({
      id: club.id,
      name: club.name,
      description: club.tagline,
      memberCount: club.memberCount,
      category: club.category,
    })),
    posts: COMMUNITY_POSTS.filter((post) =>
      includesQuery(normalized, [post.title, post.content, post.authorName]),
    ).map((post) => ({
      id: post.id,
      title: post.title,
      content: post.content,
      authorName: post.authorName,
      createdAt: post.createdAt,
    })),
    people: MOCK_PEOPLE.filter((person) =>
      includesQuery(normalized, [person.name, person.role, person.department]),
    ),
  }
}

interface ApiSearchPayload {
  events: Array<{
    id: string
    title: string
    description: string
    location: string
    start_at: string
    category: string
  }>
  clubs: Array<{
    id: string
    name: string
    description: string
    member_count: number
    category: string
  }>
  posts: Array<{
    id: string
    title: string
    content: string
    author_name: string
    created_at: string
  }>
  people: Array<{
    id: string
    employee_id: string
    full_name: string
    department: string
    job_title: string
    avatar_url?: string | null
  }>
}

async function apiSearch(query: string): Promise<SearchResults> {
  const normalized = query.trim()
  if (!normalized) return EMPTY_SEARCH_RESULTS
  const response = await apiRequest<{ data: ApiSearchPayload }>(
    `/search?q=${encodeURIComponent(normalized)}`,
  )
  return {
    events: response.data.events.map((event) => ({
      id: event.id,
      title: event.title,
      description: event.description,
      locationName: event.location,
      imageUrl: '/assets/brand/event-default.webp',
      startAt: event.start_at,
      category: event.category,
    })),
    clubs: response.data.clubs.map((club) => ({
      id: club.id,
      name: club.name,
      description: club.description,
      memberCount: club.member_count,
      category: club.category,
    })),
    posts: response.data.posts.map((post) => ({
      id: post.id,
      title: post.title,
      content: post.content,
      authorName: post.author_name,
      createdAt: post.created_at,
    })),
    people: response.data.people.map((person) => ({
      id: person.employee_id,
      employeeId: person.employee_id,
      name: person.full_name,
      role: person.job_title,
      department: person.department,
      avatarUrl: person.avatar_url ?? undefined,
    })),
  }
}

export async function searchGlobal(query: string): Promise<SearchResults> {
  return isApiMode() ? apiSearch(query) : mockSearch(query)
}
