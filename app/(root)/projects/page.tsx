import type { Metadata } from "next"
import ProjectCatalog from "@/shared/components/shared/catalog/project-catalog"

export const metadata: Metadata = { title: "Проекты" }

export default function Page() {
  return <ProjectCatalog />
}
