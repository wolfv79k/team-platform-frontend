"use client"

import "@/app/styles/catalog.css"
import "@/app/styles/catalog-details.css"
import Link from "next/link"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Plus, Users, Rocket } from "lucide-react"
import { teamsApi } from "@/services/teams.api"
import { apiErrorMessage } from "@/services/api-error"
import { BrowseLayout } from "@/shared/components/shared/layout/browse-layout"
import { useViewer } from "@/shared/components/shared/layout/viewer-provider"
import { teamKeys, useTeam } from "@/shared/lib/team-queries"
import { publicProfilePath } from "@/shared/lib/profile-routes"
import { ProfileAvatar } from "@/shared/components/shared/profile/profile-media"
import { loginUrl } from "@/shared/lib/project-display"
import { Tag } from "./catalog-tags"
import { CatalogPagination } from "./catalog-pagination"

const dateFormat = new Intl.DateTimeFormat("ru-RU", {
  dateStyle: "medium",
  timeZone: "Europe/Moscow",
})

export default function MyTeams() {
  const viewer = useViewer()
  const [page, setPage] = useState(1)
  const query = useQuery({
    queryKey: [...teamKeys.mine(viewer?.id), page],
    queryFn: ({ signal }) => teamsApi.mine({ page, limit: 12 }, signal),
    enabled: !!viewer,
  })
  return (
    <BrowseLayout title="Команды">
      {!viewer ? (
        <div className="empty-tab">
          <Users size={30} />
          <h1>Мои команды</h1>
          <p>Войди, чтобы увидеть команды, которыми ты руководишь.</p>
          <Link className="btn primary" href={loginUrl("/teams")}>
            Войти
          </Link>
        </div>
      ) : query.isPending ? (
        <div className="empty-tab">Загружаем команды…</div>
      ) : query.isError ? (
        <div className="empty-tab">
          <h2>Не удалось загрузить команды</h2>
          <p>{apiErrorMessage(query.error)}</p>
          <button className="btn secondary" onClick={() => query.refetch()}>
            Повторить
          </button>
        </div>
      ) : (
        <>
          <section className="catalog-head">
            <h1>Мои команды</h1>
            <p>Команды, которыми ты руководишь.</p>
            <div className="catalog-actions">
              <Link href="/teams/new" className="btn primary">
                <Plus size={16} aria-hidden="true" />
                Создать команду
              </Link>
            </div>
          </section>
          <section className="catalog-list" aria-live="polite">
            {query.data.items.length ? (
              <>
                <div className="community-grid">
                  {query.data.items.map((team) => (
                    <article className="community-card" key={team.id}>
                      <div className="community-card-summary">
                        <div className="catalog-cover is-fallback">
                          <Users size={26} />
                        </div>
                        <div className="community-card-body">
                          <div className="catalog-title-line">
                            <h2 className="catalog-entry-title">
                              <Link href={`/teams/${team.id}`}>{team.name}</Link>
                            </h2>
                            <Tag tone="blue">Ты капитан</Tag>
                          </div>
                          <p className="catalog-excerpt">
                            {team.description || "Описание пока не добавлено."}
                          </p>
                          <small>Создана {dateFormat.format(new Date(team.createdAt))}</small>
                        </div>
                      </div>
                    </article>
                  ))}
                </div>
                <CatalogPagination data={query.data} onPageChange={setPage} />
              </>
            ) : (
              <div className="empty-tab">
                <Users size={28} />
                <h2>У тебя пока нет команд</h2>
                <p>Создай команду для совместной работы и участия в хакатонах.</p>
              </div>
            )}
          </section>
        </>
      )}
    </BrowseLayout>
  )
}

export function TeamDetails({ id }: { id: number }) {
  const viewer = useViewer()
  const query = useTeam(viewer?.id, id)
  const team = query.data

  return (
    <BrowseLayout title={team?.name ?? "Команда"} back="/teams">
      {!viewer ? (
        <div className="empty-tab">
          <h1>Команда</h1>
          <p>Войди, чтобы открыть карточку команды.</p>
          <Link className="btn primary" href={loginUrl(`/teams/${id}`)}>Войти</Link>
        </div>
      ) : query.isPending ? (
        <div className="empty-tab" role="status">Загружаем команду…</div>
      ) : query.isError ? (
        <div className="empty-tab">
          <h1>Не удалось открыть команду</h1>
          <p role="alert">{apiErrorMessage(query.error)}</p>
          <button type="button" className="btn secondary" onClick={() => query.refetch()}>
            Повторить
          </button>
        </div>
      ) : team && (
        <article className="entity-detail detail-page">
          <header className="detail-hero detail-hero-content">
            <div className="entity-heading">
              <span className="entity-mark" aria-hidden="true"><Rocket size={25} /></span>
              <div>
                <h1>{team.name}</h1>
                <div className="detail-meta">
                  <Tag tone="blue">Ты капитан</Tag>
                  <span>Создана <time dateTime={team.createdAt}>{dateFormat.format(new Date(team.createdAt))}</time></span>
                </div>
              </div>
            </div>
            <div className="detail-actions">
              <Link href={`/teams/${id}/edit`} className="btn secondary">Редактировать</Link>
            </div>
          </header>
          <div className="detail-columns">
            <div className="detail-content">
              <section className="entity-section">
                <h2>О команде</h2>
                <p className="reading whitespace-pre-wrap">
                  {team.description || "Описание пока не добавлено."}
                </p>
              </section>
            </div>
            <aside className="detail-sidebar" aria-label="Состав команды">
              <section className="entity-section">
                <h2>Участники</h2>
                {team.teamMembers.length ? (
                  <ul className="grid gap-3">
                    {team.teamMembers.map(({ userId, user, contribution }) => {
                      const name = user.name || user.username
                      const profile = publicProfilePath(user.username)
                      return (
                        <li key={userId} className="member-row">
                          <ProfileAvatar name={name} url={user.avatarUrl} size={36} />
                          <div>
                            {profile ? <Link href={profile}><strong>{name}</strong></Link> : <strong>{name}</strong>}
                            <small>{userId === team.captainId ? "Капитан" : "Участник"}</small>
                            {contribution && <p className="reading whitespace-pre-wrap">{contribution}</p>}
                          </div>
                        </li>
                      )
                    })}
                  </ul>
                ) : <p className="reading">Участников пока нет.</p>}
              </section>
            </aside>
          </div>
        </article>
      )}
    </BrowseLayout>
  )
}
