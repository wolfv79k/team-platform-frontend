import { NextRequest, NextResponse } from "next/server"
import { handlers } from "@/auth"
import { needsRefresh, readSessionToken } from "@/services/auth-session.server"
import { isGithubPortfolioCallback } from "@/services/github-oauth.server"

export async function proxy(request: NextRequest) {
  if (request.nextUrl.pathname === "/api/auth/callback/github" && !isGithubPortfolioCallback(request)) {
    return NextResponse.next()
  }
  const token = await readSessionToken(request)
  if (!token || !needsRefresh(token)) return NextResponse.next()

  // Use Auth.js to encode and chunk the rotated JWT exactly as for /session.
  const sessionRequest = new NextRequest(new URL("/api/auth/session", request.url), {
    headers: request.headers,
  })
  const refreshed = await handlers.GET(sessionRequest)
  if (!refreshed.ok) return NextResponse.next()
  const session = await refreshed.json()
  if (session?.error) return NextResponse.next()

  const cookies = new NextResponse(null, { headers: refreshed.headers }).cookies
  const headers = new Headers(request.headers)
  for (const cookie of cookies.getAll()) {
    if (cookie.value) request.cookies.set(cookie.name, cookie.value)
    else request.cookies.delete(cookie.name)
  }
  headers.set("cookie", request.cookies.toString())
  // Forward the new cookie both to the current render/action and to the browser.
  const response = NextResponse.next({ request: { headers } })
  for (const cookie of refreshed.headers.getSetCookie()) response.headers.append("set-cookie", cookie)
  return response
}

export const config = {
  matcher: ["/((?!api/|backend/|_next/|.*\\.[^/]+$).*)", "/api/github/connect", "/api/auth/callback/github"],
}
