import { apiClient } from "./apiClient"
import { apiEndpoints } from "./apiEndpoints"
import type { PageParams, PageResponse, TeamDetail, TeamInput, TeamSummary } from "@/types/api"

export const teamsApi = {
  mine: async (params: PageParams = {}, signal?: AbortSignal) =>
    (await apiClient.get<PageResponse<TeamSummary>>(apiEndpoints.teams.mine, { params, signal }))
      .data,
  get: async (id: number, signal?: AbortSignal) =>
    (await apiClient.get<TeamDetail>(apiEndpoints.teams.detail(id), { signal })).data,
  create: async (input: TeamInput) =>
    (await apiClient.post<TeamDetail>(apiEndpoints.teams.create, input)).data,
  update: async (id: number, input: Partial<TeamInput>) =>
    (await apiClient.patch<TeamDetail>(apiEndpoints.teams.detail(id), input)).data,
}
