import { CLUBS } from '@/features/clubs/mock-clubs-data'
import type { ClubCategory, ClubItem } from '@/features/clubs/club-types'
import { apiRequest, isApiMode } from '@/lib/api-client'

const STORAGE_KEY = 'mylan-connect:club-memberships:v1'
const PROPOSAL_STORAGE_KEY = 'mylan-connect:club-proposals:v1'

export interface ClubProposalInput {
  name: string
  purpose: string
  activities: string
  expectedMembers: number
  proposerName: string
}

function loadMemberships(): Record<string, boolean> {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) ?? '{}') as Record<string, boolean>
  } catch {
    return {}
  }
}

function withMembership(club: ClubItem): ClubItem {
  const saved = loadMemberships()[club.id]
  return saved === undefined
    ? club
    : {
        ...club,
        isJoined: saved,
        memberCount:
          club.memberCount + (saved && !club.isJoined ? 1 : !saved && club.isJoined ? -1 : 0),
      }
}

function delay(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 120))
}

export interface ClubFilters {
  q: string
  category: ClubCategory | ''
  joinedOnly: boolean
}

const mockClubService = {
  async getClubs(filters: ClubFilters): Promise<ClubItem[]> {
    await delay()
    const q = filters.q.trim().toLocaleLowerCase('vi')
    return CLUBS.map(withMembership).filter((club) => {
      const matchesQuery =
        !q ||
        [club.name, club.tagline, club.description, ...club.tags]
          .join(' ')
          .toLocaleLowerCase('vi')
          .includes(q)
      return (
        matchesQuery &&
        (!filters.category || club.category === filters.category) &&
        (!filters.joinedOnly || club.isJoined)
      )
    })
  },
  async getClub(id: string): Promise<ClubItem | null> {
    await delay()
    const club = CLUBS.find((item) => item.id === id)
    return club ? withMembership(club) : null
  },
  async toggleMembership(id: string): Promise<ClubItem> {
    await delay()
    const club = CLUBS.find((item) => item.id === id)
    if (!club) throw new Error('Không tìm thấy câu lạc bộ.')
    const memberships = loadMemberships()
    const current = memberships[id] ?? club.isJoined
    memberships[id] = !current
    localStorage.setItem(STORAGE_KEY, JSON.stringify(memberships))
    return withMembership(club)
  },
  async submitProposal(input: ClubProposalInput): Promise<void> {
    await delay()
    const proposals = JSON.parse(localStorage.getItem(PROPOSAL_STORAGE_KEY) ?? '[]') as Array<
      ClubProposalInput & { id: string; status: string; createdAt: string }
    >
    proposals.push({
      ...input,
      id: `proposal-${Date.now()}`,
      status: 'PENDING',
      createdAt: new Date().toISOString(),
    })
    localStorage.setItem(PROPOSAL_STORAGE_KEY, JSON.stringify(proposals))
  },
}

interface ApiClub {
  id: string
  name: string
  category: ClubCategory
  description: string
  leader_name: string
  leader_user_id?: string | null
  member_count: number
  is_joined: number
  mhc_eligible: number
}
function mapApiClub(item: ApiClub): ClubItem {
  return {
    id: item.id,
    name: item.name,
    tagline: item.description,
    description: item.description,
    category: item.category,
    memberCount: item.member_count,
    meetingSchedule: 'Lịch sinh hoạt cập nhật trên cổng nội bộ',
    location: 'KCN Long Đức, Trà Vinh',
    leaderName: item.leader_name,
    leaderUserId: item.leader_user_id ?? null,
    isJoined: Boolean(item.is_joined),
    tags: [],
    imageUrl: '/assets/brand/club-default.webp',
    mhcEligible: Boolean(item.mhc_eligible),
  }
}
const apiClubService = {
  async getClubs(filters: ClubFilters) {
    const response = await apiRequest<{ data: ApiClub[] }>('/clubs')
    const q = filters.q.trim().toLocaleLowerCase('vi')
    return response.data
      .map(mapApiClub)
      .filter(
        (club) =>
          (!q || `${club.name} ${club.description}`.toLocaleLowerCase('vi').includes(q)) &&
          (!filters.category || club.category === filters.category) &&
          (!filters.joinedOnly || club.isJoined),
      )
  },
  async getClub(id: string) {
    return (
      (await this.getClubs({ q: '', category: '', joinedOnly: false })).find(
        (club) => club.id === id,
      ) ?? null
    )
  },
  async toggleMembership(id: string) {
    const response = await apiRequest<{ data: ApiClub }>(`/clubs/${id}/membership`, {
      method: 'POST',
    })
    return mapApiClub(response.data)
  },
  async submitProposal(input: ClubProposalInput) {
    await apiRequest('/clubs/proposals', { method: 'POST', body: JSON.stringify(input) })
  },
}

export const clubService = isApiMode() ? apiClubService : mockClubService

export function clearClubMemberships(): void {
  localStorage.removeItem(STORAGE_KEY)
  localStorage.removeItem(PROPOSAL_STORAGE_KEY)
}
