import type { Metadata } from "next"
import MyTeams from "@/shared/components/shared/catalog/my-teams"

export const metadata: Metadata = { title: "Команды" }

export default function Page() {
  return <MyTeams />
}
