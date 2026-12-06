import Link from "next/link"
import type { ReactNode } from "react"
import type { PublicUser } from "@/types/api"
import { publicProfilePath } from "@/shared/lib/profile-routes"
import { ProfileAvatar } from "@/shared/components/shared/profile/profile-media"

export function DetailAuthor({
  user,
  label,
  byline,
}: {
  user: PublicUser
  label: string
  byline?: ReactNode
}) {
  const name = user.name || user.username
  const href = publicProfilePath(user.username)

  return (
    <section className="entity-section">
      <h2>{label}</h2>
      <div className="member-row">
        <ProfileAvatar name={name} url={user.avatarUrl} size={40} />
        <div>
          {href ? <Link href={href}><strong>{name}</strong></Link> : <strong>{name}</strong>}
          <small>{byline ?? `@${user.username}`}</small>
        </div>
      </div>
    </section>
  )
}
