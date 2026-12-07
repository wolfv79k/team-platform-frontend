
"use client"

import "@/app/styles/catalog.css"
import Link from "next/link"
import { useEffect, useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { ArrowRight, ChevronDown, Plus, Search, UserRound, Users } from "lucide-react"
import { teamsApi } from "@/services/teams.api"
import { apiErrorMessage } from "@/services/api-error"
import { BrowseLayout } from "@/shared/components/shared/layout/browse-layout"
import { useViewer } from "@/shared/components/shared/layout/viewer-provider"
import { Icon } from "@/shared/components/ui/icon"
import { plural } from "@/shared/lib/catalog-preview"
import { loginUrl } from "@/shared/lib/project-display"
import { useRoles, useSkills } from "@/shared/lib/project-queries"
import { teamKeys, teamRoleLabels } from "@/shared/lib/team-queries"
import type { TeamListItem } from "@/types/api"
import { CatalogPagination } from "./catalog-pagination"
import { Skills, Tag } from "./catalog-tags"

const tabs = [
  { id: "all", text: "Все команды" },
  { id: "open", text: "Открыт набор" },
  { id: "mine", text: "Мои команды" },
] as const

function TeamCard({ team }: { team: TeamListItem }) {
  return (
    <article>
      <Link className="catalog-card" href={`/teams/${team.id}`} aria-labelledby={`team-title-${team.id}`}>
        <div className="catalog-card-body">
          <div className="catalog-card-heading">
            <div className="catalog-title-line">
              <h2 className="catalog-entry-title" id={`team-title-${team.id}`}>{team.name}</h2>
              <Tag tone={team.recruitmentOpen ? "green" : ""}>
                {team.recruitmentOpen ? "Открыт набор" : "Набор закрыт"}
              </Tag>
              {team.myRole && <Tag tone="blue">{teamRoleLabels[team.myRole]}</Tag>}
            </div>
            <ArrowRight className="catalog-card-arrow" size={18} aria-hidden="true" />
          </div>
          <p className="catalog-card-description">{team.description || "Описание пока не добавлено."}</p>
          <Skills names={team.teamSkills.map(({ skill }) => skill.name)} />
          <div className="catalog-card-meta">
            <span>
              <Users size={15} aria-hidden="true" />
              {plural(team._count.teamMembers, "участник", "участника", "участников")}
            </span>
            <span>
              <UserRound size={15} aria-hidden="true" />
              Капитан: {team.captain.name || team.captain.username}
            </span>
            {team.recruitmentOpen && team.openRoles.length > 0 && (
              <span>Открытые роли: {team.openRoles.map(({ role }) => role.name).join(", ")}</span>
            )}
          </div>
        </div>
      </Link>
    </article>
  )
}

export default function TeamCatalog() {
  const viewer = useViewer()
  const [tab, setTab] = useState<(typeof tabs)[number]["id"]>("all")
  const [search, setSearch] = useState("")
  const [debounced, setDebounced] = useState("")
  const [skill, setSkill] = useState("")
  const [role, setRole] = useState("")
  const [recruitment, setRecruitment] = useState("")
  const [page, setPage] = useState(1)
  const skills = useSkills()
  const roles = useRoles()
  const mine = tab === "mine" && !!viewer
  const query = search.trim()
  const waiting = query !== debounced

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query), 300)
    return () => clearTimeout(timer)
  }, [query])

  const filters = {
    search: query || undefined,
    skillId: Number(skill) || undefined,
    roleId: tab !== "open" && recruitment === "closed" ? undefined : Number(role) || undefined,
    recruitmentOpen: tab === "open" || recruitment === "open" ? true : recruitment === "closed" ? false : undefined,
    page,
    limit: 12,
  }
  const teams = useQuery({
    queryKey: mine ? [...teamKeys.mine(viewer.id), filters] : [...teamKeys.all, "catalog", filters],
    queryFn: ({ signal }) => mine ? teamsApi.memberships(filters, signal) : teamsApi.list(filters, signal),
    enabled: !waiting,
  })

  function reset() {
    setSearch("")
    setSkill("")
    setRole("")
    setRecruitment("")
    setPage(1)
  }

  return (
    <BrowseLayout title="Команды">
      <section className="catalog-head">
        <h1>Команды</h1>
        <p>Найди людей для проектов, совместной работы и хакатонов.</p>
        <div className="catalog-actions flex-wrap">
          <label className="searchbox">
            <Icon icon={Search} />
            <input aria-label="Поиск по командам" type="search" placeholder="Поиск по командам" maxLength={100}
              value={search} onChange={(event) => { setSearch(event.target.value); setPage(1) }} />
          </label>
          <Link className="btn primary" href={viewer ? "/teams/new" : loginUrl("/teams/new")}>
            <Icon icon={Plus} /> Создать команду
          </Link>
          {viewer && <Link className="btn secondary" href="/teams/applications">Заявки и приглашения</Link>}
        </div>
        <div className="catalog-filters" aria-label="Разделы команд">
          {tabs.filter(({ id }) => id !== "mine" || viewer).map(({ id, text }) => (
            <button type="button" className={`filter${tab === id ? " active" : ""}`} key={id}
              aria-pressed={tab === id} onClick={() => { setTab(id); setPage(1) }}>
              {text}
            </button>
          ))}
        </div>
        <div className="catalog-actions flex-wrap mt-3">
          <div className="select-wrap">
            <select aria-label="Навык" value={skill} disabled={skills.isPending}
              onChange={(event) => { setSkill(event.target.value); setPage(1) }}>
              <option value="">Все навыки</option>
              {skills.data?.map(({ id, name }) => <option value={id} key={id}>{name}</option>)}
            </select>
            <Icon icon={ChevronDown} />
          </div>
          <div className="select-wrap">
            <select aria-label="Открытая роль" value={role} disabled={roles.isPending || (tab !== "open" && recruitment === "closed")}
              onChange={(event) => { setRole(event.target.value); setPage(1) }}>
              <option value="">Все роли</option>
              {roles.data?.map(({ id, name }) => <option value={id} key={id}>{name}</option>)}
            </select>
            <Icon icon={ChevronDown} />
          </div>
          {tab !== "open" && (
            <div className="select-wrap">
              <select aria-label="Статус набора" value={recruitment}
                onChange={(event) => {
                  setRecruitment(event.target.value)
                  if (event.target.value === "closed") setRole("")
                  setPage(1)
                }}>
                <option value="">Любой статус набора</option>
                <option value="open">Набор открыт</option>
                <option value="closed">Набор закрыт</option>
              </select>
              <Icon icon={ChevronDown} />
            </div>
          )}
          {(skills.isError || roles.isError) && (
            <button className="btn quiet small" onClick={() => { void skills.refetch(); void roles.refetch() }}>
              Повторить загрузку фильтров
            </button>
          )}
        </div>
      </section>
      <section className="catalog-list" aria-label="Команды" aria-live="polite">
        {waiting || teams.isPending ? (
          <div className="empty-tab" role="status">Загружаем команды…</div>
        ) : teams.isError ? (
          <div className="empty-tab">
            <h2>Не удалось загрузить команды</h2>
            <p role="alert">{apiErrorMessage(teams.error)}</p>
            <button className="btn secondary" onClick={() => teams.refetch()}>Повторить</button>
          </div>
        ) : (
          <>
            {teams.data.items.length ? (
              <div className="catalog-stack">
                {teams.data.items.map((team) => <TeamCard key={team.id} team={team} />)}
              </div>
            ) : (
              <div className="empty-tab">
                <Icon icon={Search} />
                <h2>{mine && !query && !skill && !role && !recruitment ? "У тебя пока нет команд" : "Команды не найдены"}</h2>
                {(query || skill || role || recruitment) && <button className="btn secondary" onClick={reset}>Сбросить фильтры</button>}
              </div>
            )}
            <CatalogPagination data={teams.data} onPageChange={setPage} />
          </>
        )}
      </section>
    </BrowseLayout>
  )
}
