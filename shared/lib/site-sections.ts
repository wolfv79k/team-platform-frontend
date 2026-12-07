import { LayoutDashboard, Lightbulb, Megaphone, Rocket, UserRoundSearch, Users } from "lucide-react"

export const PEOPLE_PATH = "/directory/people"

export const sections = [
  { href: "/projects", label: "Проекты", Icon: LayoutDashboard },
  { href: "/ideas", label: "Идеи", Icon: Lightbulb },
  { href: "/teams", label: "Команды", Icon: Rocket },
  { href: PEOPLE_PATH, label: "Люди", Icon: UserRoundSearch },
  { href: "/communities", label: "Сообщества", Icon: Users },
  { href: "/events", label: "События", Icon: Megaphone },
]
