import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  clubService,
  type ClubFilters,
  type ClubProposalInput,
} from '@/features/clubs/club-service'

export const clubKeys = {
  all: ['clubs'] as const,
  list: (filters: ClubFilters) => ['clubs', 'list', filters] as const,
  detail: (id: string) => ['clubs', 'detail', id] as const,
  details: (id: string) => ['clubs', 'details', id] as const,
}

export function useClubs(filters: ClubFilters) {
  return useQuery({
    queryKey: clubKeys.list(filters),
    queryFn: () => clubService.getClubs(filters),
  })
}

export function useClub(id: string | undefined) {
  return useQuery({
    queryKey: clubKeys.detail(id ?? ''),
    queryFn: () => clubService.getClub(id ?? ''),
    enabled: Boolean(id),
  })
}

export function useClubDetails(id: string | undefined) {
  return useQuery({
    queryKey: clubKeys.details(id ?? ''),
    queryFn: () => clubService.getClubDetails(id ?? ''),
    enabled: Boolean(id),
  })
}

export function useToggleClubMembership() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: string | { id: string; note?: string }) =>
      typeof input === 'string'
        ? clubService.toggleMembership(input)
        : clubService.toggleMembership(input.id, input.note),
    onSuccess: (club) => {
      queryClient.setQueryData(clubKeys.detail(club.id), club)
      void queryClient.invalidateQueries({ queryKey: clubKeys.all })
      void queryClient.invalidateQueries({ queryKey: clubKeys.details(club.id) })
    },
  })
}

export function useSubmitClubProposal() {
  return useMutation({
    mutationFn: (input: ClubProposalInput) => clubService.submitProposal(input),
  })
}
