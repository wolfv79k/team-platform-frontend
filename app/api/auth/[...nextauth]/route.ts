import { handlers } from "@/auth"
import type { NextRequest } from "next/server"
import { finishGithubConnection, isGithubPortfolioCallback } from "@/services/github-oauth.server"
import { readSessionToken } from "@/services/auth-session.server"

export const POST = handlers.POST

export async function GET(request: NextRequest) {
  if (isGithubPortfolioCallback(request)) return finishGithubConnection(request)
  if (request.nextUrl.pathname !== "/api/auth/session") return handlers.GET(request)

  const before = await readSessionToken(request)
  const response = await handlers.GET(request)
  if (!before?.refreshToken || !response.ok) return response
  const session = await response.clone().json().catch(() => null)
  if (session?.error || session?.accessToken === before.accessToken) {
    // A read-only session response must not overwrite a concurrent rotation.
    response.headers.delete("set-cookie")
  }
  return response
}
