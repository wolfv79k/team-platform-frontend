import Link from "next/link"
import {
  Activity,
  CalendarDays,
  ArrowUpRight,
  Boxes,
  ChevronRight,
  FolderKanban,
  Layers3,
  Lightbulb,
  LogOut,
  MessageSquare,
  List,
  PanelsTopLeft,
  UsersRound,
  Contact,
} from "lucide-react"
import { leaveAccount } from "@/app/admin/actions"
import { catalog, isKind, kinds, type Kind } from "@/shared/lib/admin-catalog"

export const sectionIcons = { projects: FolderKanban, ideas: Lightbulb, communities: UsersRound }
const sections = [
  { id: "teams", title: "Команды", icon: UsersRound },
  { id: "people", title: "Профили", icon: Contact },
  { id: "hackathons", title: "Хакатоны", icon: CalendarDays },
  { id: "dictionaries", title: "Справочники", icon: List },
  { id: "moderation", title: "Модерация", icon: MessageSquare },
] as const

export function AdminFrame({
  name,
  active,
  children,
}: {
  name: string
  active?: Kind | (typeof sections)[number]["id"]
  children: React.ReactNode
}) {
  return (
    <div className="adm-layout">
      <aside className="adm-sidebar">
        <Link href="/admin" className="adm-brand">
          <span className="adm-brand-icon">
            <Layers3 size={24} />
          </span>
          TeamPlatform
        </Link>
        <nav aria-label="Администрирование">
          <span className="adm-nav-label">Рабочая область</span>
          <Link className="adm-nav-item" aria-current={!active ? "page" : undefined} href="/admin">
            <PanelsTopLeft /> Обзор
          </Link>
          <span className="adm-nav-label">Каталоги</span>
          {kinds.map((kind) => {
            const Icon = sectionIcons[kind]
            return (
              <Link
                key={kind}
                className="adm-nav-item"
                href={`/admin/${kind}`}
                aria-current={kind === active ? "page" : undefined}
              >
                <Icon />
                {catalog[kind].title}
              </Link>
            )
          })}
          {sections.map(({ id, title, icon: Icon }) => (
            <Link key={id} className="adm-nav-item" href={`/admin/${id}`}
              aria-current={active === id ? "page" : undefined}>
              <Icon /> {title}
            </Link>
          ))}
        </nav>
        <div className="adm-sidebar-foot">
          <Link href="/user" className="adm-nav-item">
            <ArrowUpRight /> На платформу
          </Link>
          <form action={leaveAccount}>
            <button className="adm-nav-item" type="submit">
              <LogOut /> Выйти из аккаунта
            </button>
          </form>
          <div className="adm-account">
            <span>{name.slice(0, 1).toUpperCase()}</span>
            <div>
              <strong>{name}</strong>
              <small>Администратор</small>
            </div>
          </div>
        </div>
      </aside>
      <div className="adm-workspace">
        <header className="adm-top">
          <div>
            <Boxes size={15} /> <Link href="/admin">Администрирование</Link> <ChevronRight size={13} />{" "}
            <strong>
              {isKind(active)
                ? catalog[active].title
                : sections.find(({ id }) => id === active)?.title ?? "Обзор"}
            </strong>
          </div>
          <Activity size={18} aria-hidden="true" />
        </header>
        <main className="adm-main">{children}</main>
      </div>
    </div>
  )
}
