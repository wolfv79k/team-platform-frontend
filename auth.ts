import type { User as AppUser } from "@/types/models"
import axios from "axios"
import { githubLoginForProfile } from "@/shared/lib/profile-routes"
import NextAuth, { CredentialsSignin } from "next-auth"
import Credentials from "next-auth/providers/credentials"
import GitHub from "next-auth/providers/github"
import { authApiUrl, postAuth, type AuthResponse } from "@/services/auth.api"
import { hasValidAccessToken, refreshBackendSession, revokeBackendSession, sessionTokens } from "@/services/auth-session.server"

interface GitHubEmail {
  email: string
  verified: boolean
  primary: boolean
}

class AuthAttemptError extends CredentialsSignin {
  constructor(code: string) {
    super()
    this.code = code
  }
}

async function authenticate(path: string, data: Record<string, string>, invalidCode: string) {
  let response: Response
  try {
    response = await postAuth(path, data)
  } catch {
    throw new AuthAttemptError("unavailable")
  }
  if (response.status === 400 || response.status === 401) throw new AuthAttemptError(invalidCode)
  if (response.status === 403) {
    const body = await response.json().catch(() => null)
    if (body?.code === "EMAIL_NOT_VERIFIED") throw new AuthAttemptError("email_not_verified")
  }
  if (!response.ok) throw new AuthAttemptError("unavailable")

  const result = await response.json() as AuthResponse
  const { token, user } = result
  if (!token || !user?.id || !user.username) throw new AuthAttemptError("unavailable")
  return {
    id: String(user.id),
    name: user.name ?? user.username,
    email: user.email,
    image: user.avatarUrl,
    ...sessionTokens(result),
    appUser: user,
  }
}

export const { handlers, auth, signIn, signOut } = NextAuth((request) => ({
  pages: { signIn: "/login", error: "/login" },
  providers: [
    GitHub({
      clientId: process.env.AUTH_GITHUB_ID,
      clientSecret: process.env.AUTH_GITHUB_SECRET,
      userinfo: {
        url: "https://api.github.com/user",
        async request({ tokens }: { tokens: { access_token?: string } }) {
          const options = {
            headers: {
              Authorization: `Bearer ${tokens.access_token}`,
              Accept: "application/vnd.github+json",
            },
            timeout: 10_000,
          }
          const [profile, emails] = await Promise.all([
            axios.get("https://api.github.com/user", options),
            axios.get<GitHubEmail[]>("https://api.github.com/user/emails", options),
          ]).catch(() => { throw new Error("Could not load the GitHub profile") })
          const verified = emails.data.filter((address) => address.verified)
          const email = verified.find((address) => address.primary) ?? verified[0]
          return { ...profile.data, email: email?.email ?? null }
        },
      },
    }),
    Credentials({
      credentials: { email: {}, password: {} },
      async authorize({ email, password }) {
        if (typeof email !== "string" || !email.trim() || email.length > 255
          || typeof password !== "string" || !password || password.length > 1024) {
          throw new AuthAttemptError("invalid_password")
        }
        return authenticate("login", { email: email.trim(), password }, "invalid_password")
      },
    }),
  ],
  callbacks: {
    async jwt({ token, account, profile, user }) {
      if (account?.type === "credentials" && user) {
        token.accessToken = user.accessToken
        token.refreshToken = user.refreshToken
        token.accessTokenExpiresAt = user.accessTokenExpiresAt
        token.error = undefined
        token.appUser = user.appUser
      }

      if (account?.provider === "github") {
        const internalSecret = process.env.AUTH_INTERNAL_SECRET
        if (!internalSecret) throw new Error("AUTH_INTERNAL_SECRET is missing")
        const providerLogin = profile && "login" in profile && typeof profile.login === "string"
          ? profile.login
          : null
        const { data } = await axios.post<AuthResponse>(
          authApiUrl("auth/oauth"),
          {
            provider: account.provider,
            providerAccountId: account.providerAccountId,
            providerLogin: githubLoginForProfile(providerLogin, user?.email ?? null),
            name: user?.name ?? null,
            email: user?.email ?? null,
            image: user?.image ?? null,
          },
          {
            headers: { "X-Internal-Secret": internalSecret },
            timeout: 75_000,
          },
        ).catch((error: unknown) => {
          if (axios.isAxiosError(error)) {
            const status = error.response?.status
            const message = error.response?.data?.error
            // Only log known error categories, never OAuth credentials, tokens or Axios request config.
            if (status === 503 && message === "Сессии временно недоступны") {
              throw new Error("TeamPlatform OAuth: backend session configuration unavailable (HTTP 503). Check JWT_REFRESH_SECRET.")
            }
            if (status === 401) {
              throw new Error("TeamPlatform OAuth: backend rejected the internal authorization (HTTP 401).")
            }
            if (status) throw new Error(`TeamPlatform OAuth: backend exchange failed (HTTP ${status}).`)
            if (error.code === "ECONNABORTED" || error.code === "ETIMEDOUT") {
              throw new Error("TeamPlatform OAuth: backend request timed out.")
            }
            throw new Error("TeamPlatform OAuth: could not reach the backend.")
          }
          throw new Error("TeamPlatform OAuth: unexpected exchange failure.")
        })
        if (!data.token || !data.user?.username) throw new Error("Invalid TeamPlatform OAuth response")
        Object.assign(token, sessionTokens(data))
        token.error = undefined
        token.appUser = data.user
      }
      // Only rotate through the session HTTP handler, which can persist cookies.
      // Server Components read the already refreshed cookie supplied by proxy.ts.
      if (!account && request?.nextUrl.pathname === "/api/auth/session") {
        return refreshBackendSession(token)
      }
      return token
    },
    session({ session, token }) {
      session.accessToken = hasValidAccessToken(token) ? token.accessToken : undefined
      session.appUser = token.appUser as AppUser | undefined
      session.error = token.error
      return session
    },
  },
  events: {
    async signOut(message) {
      if ("token" in message && message.token?.refreshToken) {
        await revokeBackendSession(message.token.refreshToken)
      }
    },
  },
}))
