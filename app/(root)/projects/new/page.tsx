import { auth } from "@/auth"
import { redirect } from "next/navigation"
import { NewProjectForm } from "@/shared/components/shared/catalog/project-form"
import { loginUrl, newProjectPath, parseProjectId } from "@/shared/lib/project-display"

export default async function Page({
  searchParams,
}: {
  searchParams: Promise<{ ideaId?: string | string[]; from?: string | string[] }>
}) {
  const { ideaId, from } = await searchParams
  const id = typeof ideaId === "string" ? parseProjectId(ideaId) ?? undefined : undefined
  const fromProfile = from === "profile"
  if (!(await auth())?.accessToken) redirect(loginUrl(newProjectPath(id, fromProfile)))
  return <NewProjectForm ideaId={id} fromProfile={fromProfile} />
}
