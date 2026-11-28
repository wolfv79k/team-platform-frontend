import { notFound } from "next/navigation"
import { CommunityPostForm } from "@/shared/components/shared/catalog/community-posts"
import { parseProjectId } from "@/shared/lib/project-display"

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = parseProjectId((await params).id)
  if (!id) notFound()
  return <CommunityPostForm id={id} />
}
