
import type { Metadata } from "next"
import PeopleCatalog from "@/shared/components/shared/catalog/people-catalog"
import { parseProjectId } from "@/shared/lib/project-display"

export const metadata: Metadata = { title: "Люди" }

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ q?: string | string[]; skillId?: string | string[]; page?: string | string[] }>
}) {
  const { q, skillId, page } = await searchParams
  const search = typeof q === "string" ? q.replaceAll("\0", "").trim().slice(0, 100) : ""
  const skill = typeof skillId === "string" ? parseProjectId(skillId) ?? undefined : undefined
  const currentPage = typeof page === "string" ? parseProjectId(page) ?? 1 : 1

  return <PeopleCatalog key={JSON.stringify([search, skill])} search={search} skillId={skill} page={currentPage} />
}
