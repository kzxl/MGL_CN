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
  leaderUserId?: string | null
  isJoined: boolean
  tags: string[]
  imageUrl: string
  /** CLB đủ điều kiện để hội viên MHC chọn làm CLB rèn luyện chính thức. */
  mhcEligible: boolean
}
