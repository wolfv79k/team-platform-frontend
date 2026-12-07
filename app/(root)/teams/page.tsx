
import type { Metadata } from "next"
import TeamCatalog from "@/shared/components/shared/catalog/team-catalog"

export const metadata: Metadata = { title: "Команды" }

export default function Page() {
  return <TeamCatalog />
}
