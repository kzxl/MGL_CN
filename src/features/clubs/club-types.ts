export type ClubCategory = 'SPORT' | 'LEARNING' | 'ART' | 'LIFESTYLE' | 'VOLUNTEER'

export interface ClubItem {
  id: string
  name: string
  tagline: string
  description: string
  category: ClubCategory
  memberCount: number
  meetingSchedule: string
  location: string
  leaderName: string
  isJoined: boolean
  tags: string[]
  imageUrl: string
}
