"use client"

import Link from "next/link"
import ThemeButton from "@/shared/components/shared/layout/theme-button"
import { ProfileIcon } from "./profile-media"
import { ShieldCheck } from "lucide-react"
import { useViewer } from "../layout/viewer-provider"
import { PEOPLE_PATH } from "@/shared/lib/site-sections"

const links = [
  ["/projects", "Проекты", "projects.svg"],
  ["/ideas", "Идеи", "ideas.svg"],
  ["/teams", "Команды", "teams.svg"],
  [PEOPLE_PATH, "Люди", "user.svg"],
  ["/communities", "Сообщества", "communities.svg"],
  ["/events", "События", "events.svg"],
] as const

function ProfileNavItem({
  href,
  className,
  children,
}: {
  href: string | null
  className: string
  children: React.ReactNode
}) {
  return href ? (
    <Link href={href} className={className}>
      {children}
    </Link>
  ) : (
    <span aria-disabled="true" className={className}>
      {children}
    </span>
  )
}

export default function ProfileNavigation() {
  const admin = useViewer()?.role === "ADMIN"
  return (
    <>
      <aside className="sticky top-0 hidden h-dvh min-h-[620px] w-60 shrink-0 flex-col px-6 py-7 lg:flex">
        <Link
          href="/user"
          className="flex items-center gap-[11px] text-heading-small leading-[28.5px] font-bold tracking-[-.6px]"
        >
          <span className="grid size-[27px] place-items-center rounded-[7px] bg-account-ink">
            <span className="size-[13px] rounded-xs border border-account-page" />
          </span>
          TeamPlatform
        </Link>
        <nav
          aria-label="Основная навигация"
          className="mt-[34px] grid gap-2 text-body-large text-account-copy"
        >
          {links.map(([href, label, icon]) => (
            <ProfileNavItem
              href={href}
              key={label}
              className="flex items-center gap-[13px] rounded-lg p-3 hover:bg-account-interaction"
            >
              <ProfileIcon file={icon} size={21} />
              {label}
            </ProfileNavItem>
          ))}
        </nav>
        <div className="mt-auto grid gap-3 px-3 pt-6 pb-10 text-xs text-account-subtle">
          {admin && <Link href="/admin" className="flex items-center gap-2.5"><ShieldCheck size={15}/>Админ-панель</Link>}
          <Link href="/" className="flex items-center gap-2.5">
            <ProfileIcon file="globe.svg" size={15} />
            Главная
          </Link>
          <ThemeButton className="flex cursor-pointer items-center gap-2.5" />
        </div>
      </aside>
      <nav
        aria-label="Основная навигация"
        className={`account-mobile-nav fixed inset-x-0 bottom-0 z-40 grid ${admin ? "grid-cols-7" : "grid-cols-6"} border-t border-account-stroke bg-account-page pb-[env(safe-area-inset-bottom)] lg:hidden`}
      >
        {links.map(([href, label, icon]) => (
          <ProfileNavItem
            href={href}
            key={label}
            className="flex flex-col items-center gap-1 py-2.5 text-center text-micro text-account-copy"
          >
            <ProfileIcon file={icon} size={21} />
            {label}
          </ProfileNavItem>
        ))}
        {admin && <Link href="/admin" className="flex flex-col items-center justify-center gap-1 text-micro"><ShieldCheck size={20}/>Панель</Link>}
      </nav>
    </>
  )
}
