"use client"

import "@/app/styles/catalog.css"
import "@/app/styles/catalog-details.css"
import Link from "next/link"
import { useSearchParams } from "next/navigation"
import { ArrowRight, ChevronDown, Plus, Search, Users } from "lucide-react"
import { useEffect, useRef, useState } from "react"
import { useProjects, useMyProjects, useSkills, useRoles } from "@/shared/lib/project-queries"
import { httpUrl, loginUrl, statusLabels, statusTone } from "@/shared/lib/project-display"
import { ProjectStatus } from "@/types/enums"
import type { ProjectListItem } from "@/types/api"
import { apiErrorMessage } from "@/services/api-error"
import { BrowseLayout } from "@/shared/components/shared/layout/browse-layout"
import { useViewer } from "@/shared/components/shared/layout/viewer-provider"
import { Icon } from "@/shared/components/ui/icon"
import { PhotoCover } from "./catalog-media"
import { Skills, Tag } from "./catalog-tags"

export function RealProjectCard({ project }: { project: ProjectListItem }) {
  const photo = httpUrl(project.coverImageUrls?.[0]) ?? httpUrl(project.logoUrl)
  const vacancies = project.projectOpenRoles.filter(({ slots }) => slots > 0)
  return (
    <article>
      <Link
        className="catalog-card"
        href={`/projects/${project.id}`}
        aria-labelledby={`catalog-title-${project.id}`}
      >
        <div className="catalog-card-body">
          <div className="catalog-card-heading">
            <div className="catalog-title-line">
              <h2 className="catalog-entry-title" id={`catalog-title-${project.id}`}>{project.name}</h2>
              <Tag tone={statusTone[project.status]}>{statusLabels[project.status]}</Tag>
            </div>
            <ArrowRight className="catalog-card-arrow" size={18} aria-hidden="true" />
          </div>
          <p className="catalog-card-description">
            {project.slogan || project.description || "Описание пока не добавлено"}
          </p>
          <Skills names={project.projectSkills.map(({ skill }) => skill.name)} />
          {vacancies.length > 0 && (
            <div className="catalog-card-meta">
              <span>
                <Users size={15} aria-hidden="true" />
                <span>
                  Открытые роли:{" "}
                  {vacancies.map(({ role, slots }) => `${role.name} (${slots})`).join(", ")}
                </span>
              </span>
            </div>
          )}
        </div>
        {photo && (
          <div className="catalog-card-cover">
            <PhotoCover photo={{ src: photo, width: 640, height: 360, alt: project.name }} />
          </div>
        )}
      </Link>
    </article>
  )
}

export default function ProjectCatalog() {
  const viewer = useViewer()
  const params = useSearchParams()
  const mine = !!viewer && params.get("tab") === "mine"
  const requestedStatus = params.get("status") as ProjectStatus
  const status = Object.values(ProjectStatus).includes(requestedStatus) ? requestedStatus : ""
  const searchParam = params.get("q") ?? ""
  const searchInput = useRef<HTMLInputElement>(null)
  const query = searchParam.trim()
  const [debouncedQuery, setDebouncedQuery] = useState(query)
  const waitingForSearch = !mine && query !== "" && query !== debouncedQuery
  const skillId = positiveInteger(params.get("skillId"))
  const roleId = positiveInteger(params.get("roleId"))
  const page = positiveInteger(params.get("page")) || 1
  const skills = useSkills()
  const roles = useRoles()

  useEffect(() => {
    // The URL changes immediately, while Next's search params can lag behind typing.
    const currentQuery = new URLSearchParams(window.location.search).get("q") ?? ""
    const field = searchInput.current
    if (field && field.value !== currentQuery) field.value = currentQuery
  }, [searchParam])

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(query), 300)
    return () => clearTimeout(timer)
  }, [query])

  function updateParams(values: Record<string, string>, replace = false) {
    const { pathname, search, hash } = window.location
    const next = new URLSearchParams(search)
    for (const [key, value] of Object.entries(values)) {
      if (value) next.set(key, value)
      else next.delete(key)
    }
    const nextSearch = next.size ? `?${next.toString()}` : ""
    if (nextSearch === search) return
    const url = `${pathname}${nextSearch}${hash}`
    if (replace) window.history.replaceState(null, "", url)
    else window.history.pushState(null, "", url)
  }

  function setPage(value: number) {
    updateParams({ page: value > 1 ? String(value) : "" })
  }
  const publicProjects = useProjects(
    {
      status: status || undefined,
      search: query || undefined,
      skillId,
      roleId,
      page,
      limit: 12,
    },
    !mine && !waitingForSearch,
  )
  const ownProjects = useMyProjects(viewer?.id, { page, limit: 12 }, mine)
  const projects = mine ? ownProjects : publicProjects
  const totalPages = Math.max(
    1,
    Math.ceil((projects.data?.total ?? 0) / (projects.data?.limit ?? 12)),
  )
  const reset = () => updateParams({ status: "", q: "", skillId: "", roleId: "", page: "" })
  return (
    <BrowseLayout title="Проекты">
      <section className="catalog-head">
        <h1>Проекты</h1>
        <p>Найди проект, в котором пригодятся твои навыки.</p>
        <div className="catalog-actions flex-wrap">
          {!mine && (
            <label className="searchbox">
              <Icon icon={Search} />
              <input
                id="catalog-search"
                ref={searchInput}
                type="search"
                aria-label="Поиск по проектам"
                placeholder="Поиск по проектам"
                defaultValue={searchParam}
                onChange={(event) => updateParams({ q: event.target.value, page: "" }, true)}
              />
            </label>
          )}
          <Link className="btn primary" href={viewer ? "/projects/new" : loginUrl("/projects/new")}>
            <Icon icon={Plus} />
            Создать проект
          </Link>
          {viewer && (
            <Link className="btn secondary" href="/projects/applications">
              Мои заявки и приглашения
            </Link>
          )}
        </div>
        {viewer && (
          <div className="catalog-filters" aria-label="Разделы проектов">
            <button
              type="button"
              className={`filter${!mine ? " active" : ""}`}
              aria-pressed={!mine}
              onClick={() => updateParams({ tab: "", page: "" })}
            >
              Каталог
            </button>
            <button
              type="button"
              className={`filter${mine ? " active" : ""}`}
              aria-pressed={mine}
              onClick={() => updateParams({ tab: "mine", page: "" })}
            >
              Мои проекты
            </button>
          </div>
        )}
        {!mine && (
          <>
            <div className="catalog-actions flex-wrap mt-3">
              <div className="select-wrap">
                <select
                  aria-label="Технология"
                  value={skillId ?? ""}
                  onChange={(e) => updateParams({ skillId: e.target.value, page: "" })}
                  disabled={skills.isPending}
                >
                  <option value="">Все технологии</option>
                  {skills.data?.map((skill) => (
                    <option key={skill.id} value={skill.id}>
                      {skill.name}
                    </option>
                  ))}
                </select>
                <Icon icon={ChevronDown} />
              </div>
              <div className="select-wrap">
                <select
                  aria-label="Открытая роль"
                  value={roleId ?? ""}
                  onChange={(e) => updateParams({ roleId: e.target.value, page: "" })}
                  disabled={roles.isPending}
                >
                  <option value="">Все роли</option>
                  {roles.data?.map((role) => (
                    <option key={role.id} value={role.id}>
                      {role.name}
                    </option>
                  ))}
                </select>
                <Icon icon={ChevronDown} />
              </div>
              {(skills.isError || roles.isError) && (
                <button
                  className="btn quiet small"
                  onClick={() => {
                    void skills.refetch()
                    void roles.refetch()
                  }}
                >
                  Повторить загрузку фильтров
                </button>
              )}
            </div>
            <div className="catalog-filters" aria-label="Фильтры по статусу">
              {["", ...Object.values(ProjectStatus)].map((value) => (
                <button
                  type="button"
                  className={`filter ${status === value ? "active" : ""}`}
                  key={value}
                  aria-pressed={status === value}
                  onClick={() => updateParams({ status: value, page: "" })}
                >
                  {value ? statusLabels[value as ProjectStatus] : "Все проекты"}
                </button>
              ))}
            </div>
          </>
        )}
      </section>
      <section className="catalog-list project-catalog" aria-live="polite">
        {waitingForSearch || projects.isPending ? (
          <div className="empty-tab">
            <p>Загружаем проекты…</p>
          </div>
        ) : projects.isError ? (
          <div className="empty-tab">
            <h2>Не удалось загрузить проекты</h2>
            <p>{apiErrorMessage(projects.error)}</p>
            <button className="btn secondary" onClick={() => projects.refetch()}>
              Повторить
            </button>
          </div>
        ) : projects.data.items.length ? (
          <>
            <div className="catalog-stack">
              {projects.data.items.map((project) => (
                <RealProjectCard key={project.id} project={project} />
              ))}
            </div>
            <div className="project-pagination">
              <button
                className="btn secondary"
                disabled={page <= 1}
                onClick={() => setPage(page - 1)}
              >
                Назад
              </button>
              <span>
                Страница {page} из {totalPages} · {projects.data.total} проектов
              </span>
              <button
                className="btn secondary"
                disabled={page >= totalPages}
                onClick={() => setPage(page + 1)}
              >
                Далее
              </button>
            </div>
          </>
        ) : (
          <div className="empty-tab">
            <Icon icon={Search} />
            <h2>{mine ? "У тебя пока нет проектов" : "Ничего не найдено"}</h2>
            {mine ? (
              <Link href="/projects/new" className="btn primary">
                Создать проект
              </Link>
            ) : (
              <>
                <p>Попробуй другой запрос или фильтры.</p>
                <button className="btn secondary" onClick={reset}>
                  Сбросить фильтры
                </button>
              </>
            )}
            {page > 1 && (
              <button className="btn quiet" onClick={() => setPage(1)}>
                На первую страницу
              </button>
            )}
          </div>
        )}
      </section>
    </BrowseLayout>
  )
}

function positiveInteger(value: string | null) {
  if (!value || !/^\d+$/.test(value)) return undefined
  const number = Number(value)
  return number > 0 && number <= 2_147_483_647 ? number : undefined
}
