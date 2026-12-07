
"use client"

import { useMutation, useQuery, useQueryClient, type QueryClient } from "@tanstack/react-query"
import { teamsApi } from "@/services/teams.api"
import type { TeamApplicationAction, TeamApplicationFilters } from "@/types/api"

export const teamKeys = {
  all: ["teams"] as const,
  mine: (viewerId?: number) => ["teams", "mine", viewerId] as const,
  detail: (viewerId?: number, id?: number) => ["teams", "detail", viewerId, id] as const,
}

export const teamRoleLabels = { OWNER: "Капитан", ADMIN: "Администратор", MEMBER: "Участник" }

export function useTeam(viewerId?: number, id?: number) {
  return useQuery({
    queryKey: teamKeys.detail(viewerId, id),
    queryFn: ({ signal }) => teamsApi.get(id!, signal),
    enabled: id !== undefined,
  })
}

export function useTeamApplications(viewerId: number | undefined, filters: TeamApplicationFilters, id?: number) {
  return useQuery({
    queryKey: [...teamKeys.all, "applications", viewerId, id, filters],
    queryFn: ({ signal }) => teamsApi.applications(filters, id, signal),
    enabled: viewerId !== undefined,
  })
}

export async function invalidateTeams(client: QueryClient) {
  await Promise.all([
    client.invalidateQueries({ queryKey: teamKeys.all }),
    client.invalidateQueries({ queryKey: ["notifications"] }),
  ])
}

export function useTeamDecision() {
  const client = useQueryClient()
  return useMutation({
    mutationFn: ({ id, action }: { id: number; action: TeamApplicationAction }) => teamsApi.decide(id, action),
    onSettled: () => invalidateTeams(client),
  })
}
