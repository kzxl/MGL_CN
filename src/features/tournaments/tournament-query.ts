import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'

import {
  addTeamMember,
  createTournament,
  generateSchedule,
  getTournament,
  getTournaments,
  registerIndividual,
  registerTeam,
  deleteTournament,
  updateMatchScore,
  updateTournament,
} from './tournament-service'
import type { CreateTournamentInput, UpdateTournamentInput } from './tournament-types'

export const tournamentKeys = {
  all: ['tournaments'] as const,
  list: () => ['tournaments', 'list'] as const,
  detail: (id: string) => ['tournaments', 'detail', id] as const,
}

export function useTournaments() {
  return useQuery({ queryKey: tournamentKeys.list(), queryFn: getTournaments })
}

export function useTournament(id: string | undefined) {
  return useQuery({
    queryKey: tournamentKeys.detail(id ?? ''),
    queryFn: () => getTournament(id ?? ''),
    enabled: Boolean(id),
  })
}

function useInvalidateTournament(id?: string) {
  const queryClient = useQueryClient()
  return async () => {
    await queryClient.invalidateQueries({ queryKey: tournamentKeys.all })
    if (id) await queryClient.invalidateQueries({ queryKey: tournamentKeys.detail(id) })
  }
}

export function useCreateTournament() {
  const queryClient = useQueryClient()
  return useMutation({
    mutationFn: (input: CreateTournamentInput) => createTournament(input),
    onSuccess: () => queryClient.invalidateQueries({ queryKey: tournamentKeys.all }),
  })
}

export function useUpdateTournament(id: string) {
  const invalidate = useInvalidateTournament(id)
  return useMutation({
    mutationFn: (input: UpdateTournamentInput) => updateTournament(id, input),
    onSuccess: invalidate,
  })
}

export function useDeleteTournament(id: string) {
  const invalidate = useInvalidateTournament(id)
  return useMutation({
    mutationFn: () => deleteTournament(id),
    onSuccess: invalidate,
  })
}

export function useRegisterIndividual(tournamentId: string) {
  const invalidate = useInvalidateTournament(tournamentId)
  return useMutation({
    mutationFn: (sportId: string) => registerIndividual(tournamentId, sportId),
    onSuccess: invalidate,
  })
}

export function useRegisterTeam(tournamentId: string) {
  const invalidate = useInvalidateTournament(tournamentId)
  return useMutation({
    mutationFn: (input: { sportId: string; teamName: string; memberEmployeeIds: string[] }) =>
      registerTeam(tournamentId, input.sportId, input),
    onSuccess: invalidate,
  })
}

export function useAddTeamMember(tournamentId: string) {
  const invalidate = useInvalidateTournament(tournamentId)
  return useMutation({
    mutationFn: (input: { participantId: string; employeeCode: string }) =>
      addTeamMember(input.participantId, input.employeeCode),
    onSuccess: invalidate,
  })
}

export function useGenerateSchedule(tournamentId: string) {
  const invalidate = useInvalidateTournament(tournamentId)
  return useMutation({
    mutationFn: (sportId: string) => generateSchedule(tournamentId, sportId),
    onSuccess: invalidate,
  })
}

export function useUpdateMatchScore(tournamentId: string) {
  const invalidate = useInvalidateTournament(tournamentId)
  return useMutation({
    mutationFn: (input: { matchId: string; scoreA: number; scoreB: number }) =>
      updateMatchScore(input.matchId, input.scoreA, input.scoreB),
    onSuccess: invalidate,
  })
}
