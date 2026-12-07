import { apiRequest } from '@/lib/api-client'
import type {
  CreateTournamentInput,
  Tournament,
  TournamentTeamMember,
  UpdateTournamentInput,
} from './tournament-types'

export async function getTournaments(): Promise<Tournament[]> {
  const response = await apiRequest<{ data: Tournament[] }>('/tournaments')
  return response.data
}

export async function getTournament(id: string): Promise<Tournament> {
  const response = await apiRequest<{ data: Tournament }>(`/tournaments/${id}`)
  return response.data
}

export async function createTournament(input: CreateTournamentInput): Promise<Tournament> {
  const response = await apiRequest<{ data: Tournament }>('/tournaments', {
    method: 'POST',
    body: JSON.stringify(input),
  })
  return response.data
}

export async function updateTournament(
  id: string,
  input: UpdateTournamentInput,
): Promise<Tournament> {
  const response = await apiRequest<{ data: Tournament }>(`/tournaments/${id}`, {
    method: 'PATCH',
    body: JSON.stringify(input),
  })
  return response.data
}

export async function deleteTournament(id: string): Promise<void> {
  await apiRequest(`/tournaments/${id}`, { method: 'DELETE' })
}

export async function registerIndividual(tournamentId: string, sportId: string): Promise<void> {
  await apiRequest(`/tournaments/${tournamentId}/sports/${sportId}/register`, {
    method: 'POST',
    body: JSON.stringify({}),
  })
}

export async function registerTeam(
  tournamentId: string,
  sportId: string,
  input: { teamName: string; memberEmployeeIds: string[] },
): Promise<{ id: string; name: string }> {
  const response = await apiRequest<{ data: { id: string; name: string } }>(
    `/tournaments/${tournamentId}/sports/${sportId}/register`,
    { method: 'POST', body: JSON.stringify(input) },
  )
  return response.data
}

export async function addTeamMember(
  participantId: string,
  employeeCode: string,
): Promise<TournamentTeamMember> {
  const response = await apiRequest<{ data: TournamentTeamMember }>(
    `/tournaments/participants/${participantId}/members`,
    { method: 'POST', body: JSON.stringify({ employeeCode }) },
  )
  return response.data
}

export async function generateSchedule(
  tournamentId: string,
  sportId: string,
): Promise<{ message: string }> {
  const response = await apiRequest<{ data: { message: string } }>(
    `/tournaments/${tournamentId}/sports/${sportId}/generate`,
    { method: 'POST', body: JSON.stringify({}) },
  )
  return response.data
}

export async function updateMatchScore(
  matchId: string,
  scoreA: number,
  scoreB: number,
): Promise<void> {
  await apiRequest(`/tournaments/matches/${matchId}`, {
    method: 'PATCH',
    body: JSON.stringify({ scoreA, scoreB }),
  })
}
