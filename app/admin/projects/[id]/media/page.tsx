import { notFound } from "next/navigation"
import { requireAdmin } from "@/services/admin-access.server"
import { AdminFrame } from "@/shared/components/admin/frame"
import { ProjectMediaSettings } from "@/shared/components/admin/media-settings"

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^\d+$/.test(id) || Number(id) < 1 || Number(id) > 2147483647) notFound()
  const admin = await requireAdmin(`/admin/projects/${id}/media`)
  return (
    <AdminFrame name={admin.name} active="projects">
      <ProjectMediaSettings id={Number(id)} />
    </AdminFrame>
  )
}
