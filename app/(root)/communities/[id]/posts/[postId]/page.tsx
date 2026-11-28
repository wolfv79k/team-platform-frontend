import { notFound } from "next/navigation"
import { CommunityPostPage } from "@/shared/components/shared/catalog/community-posts"
import { parseProjectId } from "@/shared/lib/project-display"

export default async function Page({
  params,
}: {
  params: Promise<{ id: string; postId: string }>
}) {
  const { id, postId } = await params
  const communityId = parseProjectId(id)
  const idOfPost = parseProjectId(postId)
  if (!communityId || !idOfPost) notFound()
  return <CommunityPostPage id={communityId} postId={idOfPost} />
}
