import { notFound } from "next/navigation"
import ProjectPage from "@/shared/components/shared/catalog/project-page"
import { parseProjectId } from "@/shared/lib/project-display"

export default async function Page({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>
  searchParams: Promise<{ tab?: string }>
}) {
  const id = parseProjectId((await params).id)
  if (!id) notFound()
  const initialTab = (await searchParams).tab === "applications" ? "applications" : "about"
  return <ProjectPage key={`${id}:${initialTab}`} id={id} initialTab={initialTab} />
}
