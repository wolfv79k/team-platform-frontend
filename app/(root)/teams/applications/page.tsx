
import type { Metadata } from "next"
import TeamApplications from "@/shared/components/shared/catalog/team-applications"
import { parseProjectId } from "@/shared/lib/project-display"

export const metadata: Metadata = { title: "Заявки и приглашения в команды" }

export default async function Page({ searchParams }: { searchParams: Promise<{ applicationId?: string | string[] }> }) {
  const { applicationId } = await searchParams
  return <TeamApplications applicationId={typeof applicationId === "string" ? parseProjectId(applicationId) ?? undefined : undefined} />
}
