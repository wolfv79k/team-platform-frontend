
import { apiClient } from "./apiClient"
import { apiEndpoints } from "./apiEndpoints"
import type {
  PageParams, PageResponse, TeamApplicationAction, TeamApplicationFilters, TeamApplicationInput,
  TeamApplicationView, TeamDetail, TeamFilters, TeamInput, TeamListItem, TeamMemberRole, TeamPosition,
  TeamInviteOption, TeamSummary, TeamUser,
} from "@/types/api"
import type { SkillLevel } from "@/types/enums"

const endpoints = apiEndpoints.teams

export const teamsApi = {
  list: async (params: TeamFilters, signal?: AbortSignal) =>
    (await apiClient.get<PageResponse<TeamListItem>>(endpoints.list, { params, signal })).data,
  mine: async (params: PageParams = {}, signal?: AbortSignal) =>
    (await apiClient.get<PageResponse<TeamSummary>>(endpoints.mine, { params, signal })).data,
  memberships: async (params: TeamFilters, signal?: AbortSignal) =>
    (await apiClient.get<PageResponse<TeamListItem>>(endpoints.mine, {
      params: { ...params, membership: "all" }, signal,
    })).data,
  get: async (id: number, signal?: AbortSignal) =>
    (await apiClient.get<TeamDetail>(endpoints.detail(id), { signal })).data,
  create: async (input: TeamInput) =>
    (await apiClient.post<TeamDetail>(endpoints.create, input)).data,
  update: async (id: number, input: Partial<TeamInput>) =>
    (await apiClient.patch<TeamDetail>(endpoints.detail(id), input)).data,
  memberRole: (id: number, userId: number, role: TeamMemberRole) =>
    apiClient.patch<void>(endpoints.member(id, userId), { role }),
  removeMember: (id: number, userId: number | "me") =>
    apiClient.delete<void>(endpoints.member(id, userId)),
  contribution: (id: number, contribution: string | null) =>
    apiClient.patch<void>(endpoints.member(id, "me"), { contribution }),
  setRole: (id: number, roleId: number, data: Pick<TeamPosition, "slots" | "description">) =>
    apiClient.put<void>(endpoints.role(id, roleId), data),
  setSkill: (id: number, skillId: number, skillLevel: SkillLevel) =>
    apiClient.put<void>(endpoints.skill(id, skillId), { skillLevel }),
  removeSkill: (id: number, skillId: number) => apiClient.delete<void>(endpoints.skill(id, skillId)),
  linkProject: (id: number, projectId: number) => apiClient.put<void>(endpoints.project(id, projectId)),
  unlinkProject: (id: number, projectId: number) => apiClient.delete<void>(endpoints.project(id, projectId)),
  applications: async (params: TeamApplicationFilters, id?: number, signal?: AbortSignal) =>
    (await apiClient.get<PageResponse<TeamApplicationView>>(endpoints.applications(id), { params, signal })).data,
  inviteOptions: async (userId: number, signal?: AbortSignal) =>
    (await apiClient.get<TeamInviteOption[]>(endpoints.inviteOptions(userId), { signal })).data,
  candidates: async (id: number, search: string, signal?: AbortSignal) =>
    (await apiClient.get<TeamUser[]>(endpoints.candidates(id), { params: { search }, signal })).data,
  apply: (id: number, input: TeamApplicationInput) => apiClient.post(endpoints.applications(id), input),
  invite: (id: number, input: TeamApplicationInput) => apiClient.post(endpoints.invitations(id), input),
  decide: (id: number, action: TeamApplicationAction) => action === "withdraw"
    ? apiClient.delete<void>(endpoints.application(id))
    : apiClient.patch<void>(endpoints.decision(id, action)),
}
