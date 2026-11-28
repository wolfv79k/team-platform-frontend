import { requireAdmin } from "@/services/admin-access.server"
import { AdminFrame } from "@/shared/components/admin/frame"
import { ModerationTable } from "@/shared/components/admin/moderation-table"

export default async function Page() {
  const admin = await requireAdmin("/admin/moderation")
  return (
    <AdminFrame name={admin.name} active="moderation">
      <ModerationTable />
    </AdminFrame>
  )
}
