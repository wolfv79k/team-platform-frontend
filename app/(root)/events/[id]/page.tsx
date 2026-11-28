import { notFound } from "next/navigation"
import { HackathonPage } from "@/shared/components/shared/catalog/hackathon-pages"
import { parseProjectId } from "@/shared/lib/project-display"

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  const eventId = parseProjectId(id)
  if (!eventId) notFound()
  return <HackathonPage id={eventId} />
}
