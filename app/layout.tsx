import type { Metadata } from "next"
import { cookies } from "next/headers"
import "./globals.css"
import { cn } from "@/shared/lib/utils"
import { SiteTheme } from "@/shared/components/shared/layout/site-theme"

export const metadata: Metadata = {
  title: { default: "TeamPlatform", template: "%s · TeamPlatform" },
}

export default async function RootLayout({ children }: { children: React.ReactNode }) {
  const theme = (await cookies()).get("teamplatform-theme")?.value === "dark" ? "dark" : "light"

  return (
    <html lang="ru" className={cn("font-sans", theme === "dark" && "dark")}>
      <body>
        <SiteTheme initialTheme={theme}>{children}</SiteTheme>
      </body>
    </html>
  )
}
