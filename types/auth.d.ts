import type { User as AppUser } from "@/types/models"

declare module "next-auth" {
  interface Session {
    accessToken?: string
    appUser?: AppUser
    error?: "RefreshTokenExpired" | "RefreshUnavailable"
  }
  interface User {
    accessToken?: string
    refreshToken?: string
    accessTokenExpiresAt?: number
    appUser?: AppUser
  }
}

declare module "next-auth/jwt" {
  interface JWT {
    accessToken?: string
    refreshToken?: string
    accessTokenExpiresAt?: number
    error?: "RefreshTokenExpired" | "RefreshUnavailable"
    appUser?: AppUser
  }
}
