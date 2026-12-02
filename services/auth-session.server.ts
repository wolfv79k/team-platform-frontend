import "server-only"

import { createHash } from "node:crypto"
import { getToken, type JWT } from "next-auth/jwt"
import { authApi, type AuthTokens } from "./auth.api"

const REFRESH_MARGIN_MS = 60_000
const ROTATION_CACHE_MS = 30_000

export async function readSessionToken(request: Request) {
  const secret = process.env.AUTH_SECRET ?? process.env.NEXTAUTH_SECRET
  if (!secret) return null
  const origin = process.env.AUTH_URL ?? process.env.NEXTAUTH_URL ?? request.url
  const secureCookie = new URL(origin).protocol === "https:"
  return getToken({ req: request, secret, secureCookie })
}

export function sessionTokens(data: AuthTokens) {
  const expiresAt = Date.parse(data.accessTokenExpiresAt ?? "")
  return {
    accessToken: data.token,
    refreshToken: data.refreshToken,
    accessTokenExpiresAt: Number.isFinite(expiresAt) ? expiresAt : undefined,
  }
}

export function needsRefresh(token: JWT) {
  return Boolean(token.refreshToken && token.error !== "RefreshTokenExpired" &&
    typeof token.accessTokenExpiresAt === "number" &&
    token.accessTokenExpiresAt <= Date.now() + REFRESH_MARGIN_MS)
}

export function hasValidAccessToken(token: JWT) {
  return Boolean(token.accessToken && token.error !== "RefreshTokenExpired" &&
    (token.accessTokenExpiresAt === undefined || token.accessTokenExpiresAt > Date.now()))
}

type RotationResult =
  | { status: "ok"; tokens: ReturnType<typeof sessionTokens> }
  | { status: "expired" | "unavailable" }

// Reuse a rotation for concurrent requests carrying the same old cookie. The
// short-lived result also covers requests already in flight during rotation.
const runtime = globalThis as typeof globalThis & {
  teamPlatformRotations?: Map<string, Promise<RotationResult>>
}
const rotations = runtime.teamPlatformRotations ??= new Map<string, Promise<RotationResult>>()

async function rotate(refreshToken: string): Promise<RotationResult> {
  try {
    const response = await authApi("auth/refresh", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
    })
    if (response.status === 401) return { status: "expired" }
    if (!response.ok) return { status: "unavailable" }
    const data = await response.json() as AuthTokens
    const tokens = sessionTokens(data)
    if (!tokens.accessToken || !tokens.refreshToken || !tokens.accessTokenExpiresAt ||
      tokens.accessTokenExpiresAt <= Date.now()) return { status: "unavailable" }
    return { status: "ok", tokens }
  } catch {
    return { status: "unavailable" }
  }
}

export async function refreshBackendSession(token: JWT): Promise<JWT> {
  if (!needsRefresh(token) || !token.refreshToken) return token
  const key = createHash("sha256").update(token.refreshToken).digest("hex")
  let pending = rotations.get(key)
  if (!pending) {
    pending = rotate(token.refreshToken)
    rotations.set(key, pending)
    void pending.then((result) => {
      if (result.status !== "ok") rotations.delete(key)
      else setTimeout(() => rotations.delete(key), ROTATION_CACHE_MS).unref()
    })
  }

  const result = await pending
  if (result.status === "ok") return { ...token, ...result.tokens, error: undefined }
  return { ...token, error: result.status === "expired" ? "RefreshTokenExpired" : "RefreshUnavailable" }
}

export async function revokeBackendSession(refreshToken: string) {
  const key = createHash("sha256").update(refreshToken).digest("hex")
  for (const [previousKey, pending] of rotations) {
    if (previousKey === key) rotations.delete(previousKey)
    else void pending.then((result) => {
      if (result.status === "ok" && result.tokens.refreshToken === refreshToken) rotations.delete(previousKey)
    })
  }
  try {
    const response = await authApi("auth/logout", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
      signal: AbortSignal.timeout(5_000),
    })
    if (!response.ok) console.warn("Backend session revocation failed", response.status)
  } catch {
    // Local logout must still complete during a backend outage.
    console.warn("Backend session revocation unavailable")
  }
}
