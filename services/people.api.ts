
import { apiClient } from "./apiClient"
import { apiEndpoints } from "./apiEndpoints"
import type { PageParams, PageResponse, PeopleFilters, ProfilePost, PublicProfileListItem } from "@/types/api"

export const peopleApi = {
  posts: async (username: string, params: PageParams, signal?: AbortSignal) =>
    (await apiClient.get<PageResponse<ProfilePost>>(apiEndpoints.users.posts(username), { params, signal })).data,
  list: async (params: PeopleFilters, signal?: AbortSignal) =>
    (await apiClient.get<PageResponse<PublicProfileListItem>>(apiEndpoints.users.list, { params, signal })).data,
}
