"use client"

import "@/app/styles/catalog.css"
import "@/app/styles/catalog-details.css"
import Link from "next/link"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { Users, Rocket } from "lucide-react"
import { teamsApi } from "@/services/teams.api"
import { apiErrorMessage } from "@/services/api-error"
import { BrowseLayout } from "@/shared/components/shared/layout/browse-layout"
import { useViewer } from "@/shared/components/shared/layout/viewer-provider"
import { allCollectionPages } from "@/shared/lib/collection-queries"
import { loginUrl } from "@/shared/lib/project-display"
import { Tag } from "./catalog-tags"
import { CatalogPagination } from "./catalog-pagination"

const dateFormat = new Intl.DateTimeFormat("ru-RU", {
  dateStyle: "medium",
  timeZone: "Europe/Moscow",
})

export default function MyTeams({ id }: { id?: number }) {
  const viewer = useViewer()
  const [page, setPage] = useState(1)
  const query = useQuery({
    queryKey: ["teams", "mine", viewer?.id, id === undefined ? page : "all"],
    queryFn: ({ signal }) =>
      id === undefined
        ? teamsApi.mine({ page, limit: 12 }, signal)
        : allCollectionPages((params) => teamsApi.mine(params, signal)),
    enabled: !!viewer,
  })
  const item = id === undefined ? undefined : query.data?.items.find((team) => team.id === id)
  const path = id ? `/teams/${id}` : "/teams"
  return (
    <BrowseLayout title={item?.name || "Команды"} back={id ? "/teams" : undefined}>
      {!viewer ? (
        <div className="empty-tab">
          <Users size={30} />
          <h2>Мои команды</h2>
          <p>Войди, чтобы увидеть команды, которыми ты руководишь.</p>
          <Link className="btn primary" href={loginUrl(path)}>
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
      ) : id !== undefined ? (
        item ? (
          <article className="entity-detail">
            <div className="entity-heading">
              <span className="entity-mark">
                <Rocket size={28} />
              </span>
              <div>
                <h1>{item.name}</h1>
                <Tag tone="blue">Ты капитан</Tag>
              </div>
            </div>
            <section className="entity-section mt-6">
              <h2>О команде</h2>
              <p className="reading whitespace-pre-wrap">
                {item.description || "Описание пока не добавлено."}
              </p>
              <p className="reading mt-3">Создана {dateFormat.format(new Date(item.createdAt))}</p>
            </section>
            <section className="entity-section">
              <h2>Участие в хакатонах</h2>
              <p className="reading">Выбери открытый хакатон и зарегистрируй команду.</p>
              <Link href="/events" className="btn primary mt-3">
                Найти хакатон
              </Link>
            </section>
          </article>
        ) : (
          <div className="empty-tab">
            <h2>Команда недоступна</h2>
            <p>Доступны команды, капитаном которых ты являешься.</p>
            <Link href="/teams" className="btn secondary">
              Мои команды
            </Link>
          </div>
        )
      ) : (
        <>
          <section className="catalog-head">
            <h1>Мои команды</h1>
            <p>Команды, в которых ты капитан. Выбери команду для участия в хакатоне.</p>
            <div className="catalog-actions">
              <Link href="/events" className="btn secondary">
                Хакатоны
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
                <p>Здесь появятся команды, назначенные тебе как капитану.</p>
              </div>
            )}
            <p className="reading mt-4">
              Создание команд и заявки станут доступны после подключения соответствующих API.
            </p>
          </section>
        </>
      )}
    </BrowseLayout>
  )
}
