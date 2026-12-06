import { notFound } from "next/navigation"
import { TeamDetails } from "@/shared/components/shared/catalog/my-teams"
import { parseProjectId } from "@/shared/lib/project-display"

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const id = parseProjectId((await params).id)
  if (!id) notFound()
  return <TeamDetails id={id} />
}
