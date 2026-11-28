import { apiClient } from "./apiClient"
import { apiEndpoints } from "./apiEndpoints"
import type {
  CommunityView,
  CreatedCommunity,
  CommunityPostView,
  CreatePostInput,
  PostCommentView,
  PageParams,
  PageResponse,
} from "@/types/api"

type CommunityInput = { name: string; description?: string }
const c = apiEndpoints.communities
export const communitiesApi = {
  list: async (params?: PageParams & { search?: string }, signal?: AbortSignal) =>
    (await apiClient.get<PageResponse<CommunityView>>(c.list, { params, signal })).data,
  get: async (id: number) => (await apiClient.get<CommunityView>(c.detail(id))).data,
  create: async (input: CommunityInput) =>
    (await apiClient.post<CreatedCommunity>(c.list, input)).data,
  update: async (id: number, input: Partial<CommunityInput>) =>
    (await apiClient.patch<CommunityView>(c.detail(id), input)).data,
  remove: async (id: number) => {
    await apiClient.delete(c.detail(id))
  },
  join: async (id: number) => {
    await apiClient.put(c.membership(id))
  },
  leave: async (id: number) => {
    await apiClient.delete(c.membership(id))
  },
  posts: async (id: number, params?: PageParams, signal?: AbortSignal) =>
    (await apiClient.get<PageResponse<CommunityPostView>>(c.posts(id), { params, signal })).data,
  createPost: async (id: number, input: CreatePostInput) =>
    (await apiClient.post<CommunityPostView>(c.posts(id), input)).data,
  removePost: async (id: number, postId: number, asAdmin = false) => {
    await apiClient.delete(asAdmin ? apiEndpoints.admin.post(id, postId) : c.post(id, postId))
  },
  comments: async (id: number, postId: number, params?: PageParams, signal?: AbortSignal) =>
    (await apiClient.get<PageResponse<PostCommentView>>(c.comments(id, postId), { params, signal }))
      .data,
  createComment: async (id: number, postId: number, text: string) =>
    (await apiClient.post<PostCommentView>(c.comments(id, postId), { text })).data,
  removeComment: async (id: number, postId: number, commentId: number, asAdmin = false) => {
    await apiClient.delete(
      asAdmin
        ? apiEndpoints.admin.comment(id, postId, commentId)
        : c.comment(id, postId, commentId),
    )
  },
}
