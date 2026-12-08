import { requireAdmin } from "@/services/admin-access.server"
import { AdminFrame } from "@/shared/components/admin/frame"
import { DirectoryTable } from "@/shared/components/admin/directory-table"

export default async function Page() {
  const admin = await requireAdmin("/admin/people")
  return (
    <AdminFrame name={admin.name} active="people">
      <DirectoryTable kind="people" />
    </AdminFrame>
  )
}
