"use client"

import { useQuery } from "@tanstack/react-query"
import { teamsApi } from "@/services/teams.api"

export const teamKeys = {
  mine: (viewerId?: number) => ["teams", "mine", viewerId] as const,
  detail: (viewerId?: number, id?: number) => ["teams", "detail", viewerId, id] as const,
}

export function useTeam(viewerId?: number, id?: number) {
  return useQuery({
    queryKey: teamKeys.detail(viewerId, id),
    queryFn: ({ signal }) => teamsApi.get(id!, signal),
    enabled: viewerId !== undefined && id !== undefined,
  })
}
