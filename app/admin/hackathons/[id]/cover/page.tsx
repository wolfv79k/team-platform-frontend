import { notFound } from "next/navigation"
import { requireAdmin } from "@/services/admin-access.server"
import { AdminFrame } from "@/shared/components/admin/frame"
import { HackathonCoverSettings } from "@/shared/components/admin/media-settings"

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params
  if (!/^\d+$/.test(id) || Number(id) < 1 || Number(id) > 2147483647) notFound()
  const admin = await requireAdmin(`/admin/hackathons/${id}/cover`)
  return (
    <AdminFrame name={admin.name} active="hackathons">
      <HackathonCoverSettings id={Number(id)} />
    </AdminFrame>
  )
}
