
"use client"

import "@/app/styles/catalog-details.css"
import Link from "next/link"
import { useState } from "react"
import { Users } from "lucide-react"
import { apiErrorMessage } from "@/services/api-error"
import { BrowseLayout } from "@/shared/components/shared/layout/browse-layout"
import { useViewer } from "@/shared/components/shared/layout/viewer-provider"
import { teamRoleLabels, useTeam } from "@/shared/lib/team-queries"
import { Tag } from "./catalog-tags"
import { TeamApplicationPanel } from "./team-applications"
import { TeamPositions, TeamProjects, TeamRoster, TeamSkills } from "./team-management"

const dateFormat = new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeZone: "Europe/Moscow" })

export default function TeamPage({ id }: { id: number }) {
  const viewer = useViewer()
  const query = useTeam(viewer?.id, id)
  const [selection, setSelection] = useState<{ roleId?: number; index: number }>({ index: 0 })
  const team = query.data
  const canManage = team?.myRole === "OWNER" || team?.myRole === "ADMIN"

  return (
    <BrowseLayout title={team?.name ?? "Команда"} back="/teams">
      {query.isPending ? (
        <div className="empty-tab" role="status">Загружаем команду…</div>
      ) : query.isError ? (
        <div className="empty-tab">
          <h1>Не удалось открыть команду</h1>
          <p role="alert">{apiErrorMessage(query.error)}</p>
          <button type="button" className="btn secondary" onClick={() => query.refetch()}>Повторить</button>
        </div>
      ) : (
        <article className="entity-detail detail-page">
          <header className="detail-hero detail-hero-content">
            <div className="entity-heading">
              <span className="entity-mark" aria-hidden="true"><Users size={25} /></span>
              <div className="min-w-0 break-words">
                <h1>{query.data.name}</h1>
                <div className="detail-meta">
                  <Tag tone={query.data.recruitmentOpen ? "green" : ""}>{query.data.recruitmentOpen ? "Открыт набор" : "Набор закрыт"}</Tag>
                  {query.data.myRole && <Tag tone="blue">{teamRoleLabels[query.data.myRole]}</Tag>}
                  <span>Создана <time dateTime={query.data.createdAt}>{dateFormat.format(new Date(query.data.createdAt))}</time></span>
                </div>
              </div>
            </div>
            <div className="detail-actions">
              {canManage && <Link href={`/teams/${id}/edit`} className="btn secondary">Редактировать</Link>}
              {viewer && <a href="#team-applications" className="btn secondary">Заявки и приглашения</a>}
            </div>
          </header>
          <div className="detail-columns">
            <div className="detail-content">
              <section className="entity-section">
                <h2>О команде</h2>
                <p className="reading whitespace-pre-wrap break-words">{query.data.description || "Описание пока не добавлено."}</p>
              </section>
              <TeamPositions team={query.data} canManage={canManage} signedIn={!!viewer}
                onApply={(roleId) => setSelection(({ index }) => ({ roleId, index: index + 1 }))} />
              {viewer && <TeamApplicationPanel key={`${viewer.id}-${id}`} team={query.data} viewerId={viewer.id}
                selectedRole={selection.roleId} selection={selection.index} />}
              <TeamSkills team={query.data} canManage={canManage} />
              <TeamProjects team={query.data} viewerId={viewer?.id} canManage={canManage} />
            </div>
            <TeamRoster team={query.data} viewerId={viewer?.id} />
          </div>
        </article>
      )}
    </BrowseLayout>
  )
}
