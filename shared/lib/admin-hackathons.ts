import { useQuery } from "@tanstack/react-query"
import { useState, useEffect } from "react"
import { hackathonsApi } from "@/services/hackathons.api"
import { allCollectionPages } from "./collection-queries"
import type { HackathonView } from "@/types/api"

export const hackathonKey = ["admin-hackathons"] as const
export function useAdminTime() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [])
  return now
}
export function useAdminHackathons() {
  return useQuery({
    queryKey: hackathonKey,
    queryFn: ({ signal }) => allCollectionPages((params) => hackathonsApi.list(params, signal)),
  })
}
export function hackathonStatus(item: HackathonView, now: number) {
  if (Date.parse(item.endDate) <= now) return "Завершён"
  if (Date.parse(item.startDate) <= now) return "Идёт сейчас"
  return Date.parse(item.registrationDeadline) <= now ? "Регистрация закрыта" : "Регистрация открыта"
}
