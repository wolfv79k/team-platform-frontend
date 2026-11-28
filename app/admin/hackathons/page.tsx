import { requireAdmin } from "@/services/admin-access.server"
import { AdminFrame } from "@/shared/components/admin/frame"
import { HackathonTable } from "@/shared/components/admin/hackathon-table"

export default async function Page() {
  const admin = await requireAdmin("/admin/hackathons")
  return (
    <AdminFrame name={admin.name} active="hackathons">
      <HackathonTable />
    </AdminFrame>
  )
}
