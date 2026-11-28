import { apiClient } from "./apiClient"
import { apiEndpoints } from "./apiEndpoints"
import type { PageParams, PageResponse, TeamSummary } from "@/types/api"

export const teamsApi = {
  mine: async (params: PageParams = {}, signal?: AbortSignal) =>
    (await apiClient.get<PageResponse<TeamSummary>>(apiEndpoints.teams.mine, { params, signal }))
      .data,
}
