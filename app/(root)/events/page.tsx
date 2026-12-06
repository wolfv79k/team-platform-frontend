import type { Metadata } from "next"
import { HackathonCatalog } from "@/shared/components/shared/catalog/hackathon-pages"

export const metadata: Metadata = { title: "События" }

export default function Page() {
  return <HackathonCatalog />
}
