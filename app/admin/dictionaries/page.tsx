import { requireAdmin } from "@/services/admin-access.server"
import { AdminFrame } from "@/shared/components/admin/frame"
import { DictionaryTable } from "@/shared/components/admin/dictionary-table"

export default async function Page() {
  const admin = await requireAdmin("/admin/dictionaries")
  return (
    <AdminFrame name={admin.name} active="dictionaries">
      <DictionaryTable />
    </AdminFrame>
  )
}
