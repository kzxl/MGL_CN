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

export interface ColleagueProfileUser {
  id: string
  employeeId: string
  fullName: string
  email: string
  department: string
  jobTitle: string
  site: string
  company: string
  avatarUrl?: string
  coverUrl?: string
  roles: string[]
}

export interface ColleagueProfileClub {
  id: string
  name: string
  category: string
  imageUrl?: string
  memberCount: number
}

export interface ColleagueProfileAppreciation {
  id: string
  fromName: string
  toEmployeeId: string
  toName: string
  message: string
  value: string
  createdAt: string
}

export interface ColleagueProfileStats {
  activeEvents: number
  joinedClubs: number
  appreciations: number
  points: number
}

export interface ColleagueProfile {
  user: ColleagueProfileUser
  clubs: ColleagueProfileClub[]
  appreciations: ColleagueProfileAppreciation[]
  stats: ColleagueProfileStats
}

export async function getEmployeeProfile(identifier: string): Promise<ColleagueProfile> {
  const response = await apiRequest<{ data: ColleagueProfile }>(
    `/users/profile/${encodeURIComponent(identifier)}`,
  )
  return response.data
}
