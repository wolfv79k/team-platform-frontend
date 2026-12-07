
"use client"

import "@/app/styles/catalog.css"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { ArrowRight, ChevronDown, MapPin, Search } from "lucide-react"
import { useQuery } from "@tanstack/react-query"
import { peopleApi } from "@/services/people.api"
import { apiErrorMessage } from "@/services/api-error"
import { BrowseLayout } from "@/shared/components/shared/layout/browse-layout"
import { ProfileAvatar } from "@/shared/components/shared/profile/profile-media"
import { Icon } from "@/shared/components/ui/icon"
import { useSkills } from "@/shared/lib/project-queries"
import { publicProfilePath } from "@/shared/lib/profile-routes"
import { PEOPLE_PATH } from "@/shared/lib/site-sections"
import type { PublicProfileListItem } from "@/types/api"
import { CatalogPagination } from "./catalog-pagination"
import { Skills } from "./catalog-tags"

function PersonCard({ person }: { person: PublicProfileListItem }) {
  const name = person.name || person.username
  const path = publicProfilePath(person.username)
  const titleId = `person-title-${person.id}`
  const content = (
    <>
      <div className="catalog-card-mark" aria-hidden="true">
        <ProfileAvatar name={name} url={person.avatarUrl} size={44} />
      </div>
      <div className="catalog-card-body">
        <div className="catalog-card-heading">
          <h2 className="catalog-entry-title" id={titleId}>{name}</h2>
          {path && <ArrowRight className="catalog-card-arrow" size={18} aria-hidden="true" />}
        </div>
        <p className="catalog-card-username">@{person.username}</p>
        {person.bio && <p className="catalog-card-description">{person.bio}</p>}
        <Skills names={person.userSkills.map(({ skill }) => skill.name)} />
        {person.location && (
          <div className="catalog-card-meta">
            <span><MapPin size={15} aria-hidden="true" />{person.location.name}</span>
          </div>
        )}
      </div>
    </>
  )
  return (
    <article>
      {path ? <Link className="catalog-card" href={path} aria-labelledby={titleId}>{content}</Link>
        : <div className="catalog-card">{content}</div>}
    </article>
  )
}

export default function PeopleCatalog({ search, skillId, page }: {
  search: string; skillId?: number; page: number
}) {
  const router = useRouter()
  const filters = { search: search || undefined, skillId, page, limit: 12 }
  const skills = useSkills()
  const people = useQuery({
    queryKey: ["people", filters],
    queryFn: ({ signal }) => peopleApi.list(filters, signal),
  })

  function navigate(query: string, skill: number | undefined, targetPage = 1) {
    const params = new URLSearchParams()
    if (query) params.set("q", query)
    if (skill) params.set("skillId", String(skill))
    if (targetPage > 1) params.set("page", String(targetPage))
    router.push(params.size ? `${PEOPLE_PATH}?${params}` : PEOPLE_PATH)
  }

  return (
    <BrowseLayout title="Люди">
      <section className="catalog-head">
        <h1>Люди</h1>
        <p>Найди участников для команды и посмотри их портфолио.</p>
        <form className="catalog-actions flex-wrap" onSubmit={(event) => {
          event.preventDefault()
          const data = new FormData(event.currentTarget)
          navigate(String(data.get("q") ?? "").trim(), Number(data.get("skillId")) || undefined)
        }}>
          <label className="searchbox">
            <Icon icon={Search} />
            <input name="q" type="search" maxLength={100} defaultValue={search}
              aria-label="Поиск людей" placeholder="Имя, ник или навык" />
          </label>
          <div className="select-wrap">
            <select name="skillId" aria-label="Навык" defaultValue={skillId ?? ""}
              onChange={(event) => event.currentTarget.form?.requestSubmit()}>
              <option value="">Все навыки</option>
              {skillId !== undefined && !skills.data?.some(({ id }) => id === skillId) &&
                <option value={skillId}>Выбранный навык</option>}
              {skills.data?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
            </select>
            <Icon icon={ChevronDown} />
          </div>
          <button type="submit" className="btn primary">Найти</button>
        </form>
        {skills.isError && <button className="btn quiet small mt-2" onClick={() => skills.refetch()}>Повторить загрузку навыков</button>}
      </section>
      <section className="catalog-list" aria-label="Результаты поиска" aria-live="polite">
        {people.isPending ? (
          <div className="empty-tab" role="status">Загружаем профили…</div>
        ) : people.isError ? (
          <div className="empty-tab">
            <h2>Не удалось загрузить профили</h2>
            <p role="alert">{apiErrorMessage(people.error)}</p>
            <button type="button" className="btn secondary" onClick={() => people.refetch()}>Повторить</button>
          </div>
        ) : (
          <>
            {people.data.items.length ? (
              <div className="catalog-stack">
                {people.data.items.map((person) => <PersonCard key={person.id} person={person} />)}
              </div>
            ) : (
              <div className="empty-tab">
                <Icon icon={Search} />
                <h2>Профили не найдены</h2>
                {(search || skillId || page > 1) && <Link className="btn secondary" href={PEOPLE_PATH}>Сбросить фильтры</Link>}
              </div>
            )}
            <CatalogPagination data={people.data} onPageChange={(next) => navigate(search, skillId, next)} />
          </>
        )}
      </section>
    </BrowseLayout>
  )
}
