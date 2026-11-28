import { apiClient } from "./apiClient"
import { apiEndpoints } from "./apiEndpoints"
import type { NotificationView, PageParams, PageResponse } from "@/types/api"

export type NotificationFilters = PageParams & { isRead?: boolean }
export const notificationsApi = {
  list: async (params: NotificationFilters = {}, signal?: AbortSignal) =>
    (
      await apiClient.get<PageResponse<NotificationView>>(apiEndpoints.notifications.list, {
        params,
        signal,
      })
    ).data,
  read: async (id: number) => {
    await apiClient.patch(apiEndpoints.notifications.read(id))
  },
}
