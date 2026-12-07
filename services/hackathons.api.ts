import { apiClient } from "./apiClient"
import { apiEndpoints } from "./apiEndpoints"
import type { CreateHackathonInput, HackathonView, PageParams, PageResponse } from "@/types/api"

const h = apiEndpoints.hackathons
export const hackathonsApi = {
  list: async (params: PageParams = {}, signal?: AbortSignal) =>
    (await apiClient.get<PageResponse<HackathonView>>(h.list, { params, signal })).data,
  get: async (id: number, signal?: AbortSignal) =>
    (await apiClient.get<HackathonView>(h.detail(id), { signal })).data,
  create: async (input: CreateHackathonInput) =>
    (await apiClient.post<HackathonView>(h.list, input)).data,
  uploadCover: async (id: number, file: File) => {
    const data = new FormData()
    data.append("cover", file)
    return (await apiClient.put<{ coverImageUrl: string }>(h.cover(id), data, {
      headers: { "Content-Type": "multipart/form-data" },
    })).data
  },
  removeCover: async (id: number) =>
    (await apiClient.delete<{ coverImageUrl: null }>(h.cover(id))).data,
  register: async (id: number, teamId: number) => {
    await apiClient.put(h.register(id, teamId))
  },
}
