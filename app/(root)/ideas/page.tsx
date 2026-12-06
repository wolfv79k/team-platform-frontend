import type { Metadata } from "next"
import RealCollectionCatalog from "@/shared/components/shared/catalog/real-collection-catalog"

export const metadata: Metadata = { title: "Идеи" }

export default function Page() {
  return <RealCollectionCatalog kind="ideas" />
}
