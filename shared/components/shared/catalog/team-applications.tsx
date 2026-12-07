
"use client"

import "@/app/styles/catalog-details.css"
import Link from "next/link"
import { useEffect, useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { teamsApi } from "@/services/teams.api"
import { apiErrorMessage } from "@/services/api-error"
import { BrowseLayout } from "@/shared/components/shared/layout/browse-layout"
import { useViewer } from "@/shared/components/shared/layout/viewer-provider"
import { ProfileAvatar } from "@/shared/components/shared/profile/profile-media"
import { applicationStatusLabels, applicationTypeLabels, loginUrl } from "@/shared/lib/project-display"
import { invalidateTeams, teamKeys, useTeamApplications, useTeamDecision } from "@/shared/lib/team-queries"
import { publicProfilePath } from "@/shared/lib/profile-routes"
import { ApplicationStatus, ApplicationType } from "@/types/enums"
import type {
  TeamApplicationAction, TeamApplicationDirection, TeamApplicationStatus, TeamApplicationView, TeamDetail, TeamUser,
} from "@/types/api"
import { CatalogPagination } from "./catalog-pagination"
import { Tag } from "./catalog-tags"

const statusLabels = { ...applicationStatusLabels, WITHDRAWN: "Отозвана" }
const dateFormat = new Intl.DateTimeFormat("ru-RU", { dateStyle: "medium", timeZone: "Europe/Moscow" })
const directions = [
  { id: "", name: "Все" }, { id: "incoming", name: "Входящие" }, { id: "outgoing", name: "Исходящие" },
] as const

function ApplicationRows({ items, showTeam }: { items: TeamApplicationView[]; showTeam: boolean }) {
  const mutation = useTeamDecision()
  function decide(id: number, action: TeamApplicationAction) {
    if (action === "withdraw" && !window.confirm("Отозвать заявку или приглашение?")) return
    mutation.mutate({ id, action })
  }
  if (!items.length) return <p className="reading">Заявок и приглашений пока нет.</p>
  return (
    <div className="project-application-list">
      {items.map((item) => {
        const name = item.user.name || item.user.username
        const profile = publicProfilePath(item.user.username)
        const pending = item.status === ApplicationStatus.PENDING
        return (
          <article key={item.id} className="project-application">
            <div className="member-row">
              <ProfileAvatar name={name} url={item.user.avatarUrl} size={36} />
              <div>
                {profile ? <Link href={profile}><strong>{name}</strong></Link> : <strong>{name}</strong>}
                <small>{applicationTypeLabels[item.type]} · {item.direction === "incoming" ? "Входящая" : "Исходящая"}</small>
              </div>
              <Tag tone={pending ? "blue" : item.status === ApplicationStatus.ACCEPTED ? "green" : ""}>
                {statusLabels[item.status]}
              </Tag>
            </div>
            {showTeam && <Link href={`/teams/${item.team.id}`} className="project-inline-link">{item.team.name}</Link>}
            {item.role && <p className="reading">{item.role.name}</p>}
            {item.type === ApplicationType.INVITATION && item.sender && (
              <small>Пригласил(а) {item.sender.name || item.sender.username}</small>
            )}
            {item.message && <p className="reading whitespace-pre-wrap break-words">{item.message}</p>}
            <small><time dateTime={item.createdAt}>{dateFormat.format(new Date(item.createdAt))}</time></small>
            {(item.canDecide || item.canWithdraw) && (
              <div className="project-action-row">
                {item.canDecide && (
                  <>
                    <button className="btn primary small" disabled={mutation.isPending} onClick={() => decide(item.id, "accept")}>Принять</button>
                    <button className="btn secondary small" disabled={mutation.isPending} onClick={() => decide(item.id, "decline")}>Отклонить</button>
                  </>
                )}
                {item.canWithdraw && <button className="btn secondary small" disabled={mutation.isPending} onClick={() => decide(item.id, "withdraw")}>Отозвать</button>}
              </div>
            )}
            {mutation.isError && mutation.variables.id === item.id && (
              <p className="field-error" role="alert">{apiErrorMessage(mutation.error)}</p>
            )}
          </article>
        )
      })}
    </div>
  )
}

function CandidatePicker({ teamId, viewerId, candidate, onSelect }: {
  teamId: number; viewerId: number; candidate: TeamUser | null; onSelect: (candidate: TeamUser | null) => void
}) {
  const [search, setSearch] = useState("")
  const query = search.trim().replace(/^@/, "").trim()
  const [debounced, setDebounced] = useState("")
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query), 300)
    return () => clearTimeout(timer)
  }, [query])
  const candidates = useQuery({
    queryKey: [...teamKeys.all, "candidates", viewerId, teamId, debounced],
    queryFn: ({ signal }) => teamsApi.candidates(teamId, debounced, signal),
    enabled: !candidate && debounced.length >= 2 && query === debounced,
  })
  if (candidate) return (
    <div className="project-action-row">
      <span>{candidate.name || candidate.username} (@{candidate.username})</span>
      <button className="btn secondary small" type="button" onClick={() => onSelect(null)}>Выбрать другого</button>
    </div>
  )

  return (
    <div className="field">
      <label htmlFor="team-candidate">Поиск по имени или имени пользователя</label>
      <input id="team-candidate" type="search" maxLength={100} value={search}
        onChange={(event) => setSearch(event.target.value)} />
      {query.length >= 2 && (
        <div aria-live="polite">
          {query !== debounced || candidates.isPending ? (
            <p className="reading">Ищем пользователей…</p>
          ) : candidates.isError ? (
            <p className="field-error" role="alert">{apiErrorMessage(candidates.error)}</p>
          ) : candidates.data.length ? (
            <ul className="grid gap-2">
              {candidates.data.map((user) => (
                <li key={user.id}>
                  <button className="btn secondary small" type="button" onClick={() => onSelect(user)}>
                    {user.name || user.username} (@{user.username})
                  </button>
                </li>
              ))}
            </ul>
          ) : <p className="reading">Подходящих пользователей не найдено.</p>}
        </div>
      )}
    </div>
  )
}

function ApplicationForm({ team, viewerId, invite, selectedRole }: {
  team: TeamDetail; viewerId: number; invite: boolean; selectedRole?: number
}) {
  const client = useQueryClient()
  const [candidate, setCandidate] = useState<TeamUser | null>(null)
  const [message, setMessage] = useState("")
  const [roleId, setRoleId] = useState(selectedRole ? String(selectedRole) : "")
  const positions = team.openRoles.filter((position) => position.slots > 0)
  const mutation = useMutation({
    mutationFn: () => {
      const input = {
        userId: candidate?.id,
        roleId: roleId ? Number(roleId) : undefined,
        message: message.trim() || undefined,
      }
      return invite ? teamsApi.invite(team.id, input) : teamsApi.apply(team.id, input)
    },
    onSuccess: async () => {
      setCandidate(null)
      setMessage("")
      setRoleId("")
      await invalidateTeams(client)
    },
  })
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (mutation.isPending || (invite && !candidate) || (!invite && !roleId)) return
    mutation.mutate()
  }

  return (
    <form className="project-inline-form" onSubmit={submit}>
      <h3>{invite ? "Пригласить участника" : "Подать заявку"}</h3>
      <fieldset disabled={mutation.isPending} className="grid gap-3">
        {invite && <CandidatePicker teamId={team.id} viewerId={viewerId} candidate={candidate} onSelect={setCandidate} />}
        <div className="field">
          <label htmlFor="team-application-role">Позиция</label>
          <select id="team-application-role" value={roleId} required={!invite}
            onChange={(event) => setRoleId(event.target.value)}>
            <option value="">{invite ? "Без привязки к позиции" : "Выбери позицию"}</option>
            {positions.map(({ role, slots }) => <option key={role.id} value={role.id}>{role.name} · мест: {slots}</option>)}
          </select>
        </div>
        <div className="field">
          <label htmlFor="team-application-message">{invite ? "Сообщение" : "Сопроводительное сообщение"}</label>
          <textarea id="team-application-message" rows={3} maxLength={3000} value={message}
            onChange={(event) => setMessage(event.target.value)}
            placeholder={invite ? "Расскажи о команде" : "Расскажи, чем хочешь помочь команде"} />
        </div>
        <button className="btn primary justify-self-start" type="submit" disabled={invite ? !candidate : !roleId}>
          {invite ? "Отправить приглашение" : "Отправить заявку"}
        </button>
      </fieldset>
      {mutation.isError && <p className="field-error" role="alert">{apiErrorMessage(mutation.error)}</p>}
      {mutation.isSuccess && <p className="reading" role="status">{invite ? "Приглашение отправлено." : "Заявка отправлена."}</p>}
    </form>
  )
}

function ApplicationList({ viewerId, teamId, applicationId }: { viewerId: number; teamId?: number; applicationId?: number }) {
  const [page, setPage] = useState(1)
  const [status, setStatus] = useState<TeamApplicationStatus | "">("")
  const [type, setType] = useState<ApplicationType | "">("")
  const [direction, setDirection] = useState<TeamApplicationDirection | "">("")
  const query = useTeamApplications(viewerId, {
    page, limit: 10, applicationId, status: status || undefined, type: type || undefined, direction: direction || undefined,
  }, teamId)

  return (
    <>
      {!applicationId && (
        <>
          <div className="catalog-filters" aria-label="Направление">
            {directions.map(({ id, name }) => (
              <button key={id} type="button" className={`filter${id === direction ? " active" : ""}`}
                aria-pressed={id === direction} onClick={() => { setDirection(id); setPage(1) }}>{name}</button>
            ))}
          </div>
          <div className="form-grid my-4">
            <div className="field">
              <label htmlFor="team-list-status">Статус</label>
              <select id="team-list-status" value={status}
                onChange={(event) => { setStatus(event.target.value as TeamApplicationStatus | ""); setPage(1) }}>
                <option value="">Все статусы</option>
                {Object.entries(statusLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="team-list-type">Тип</label>
              <select id="team-list-type" value={type}
                onChange={(event) => { setType(event.target.value as ApplicationType | ""); setPage(1) }}>
                <option value="">Все типы</option>
                {Object.entries(applicationTypeLabels).map(([id, label]) => <option key={id} value={id}>{label}</option>)}
              </select>
            </div>
          </div>
        </>
      )}
      <div aria-live="polite">
        {query.isPending ? <p className="reading" role="status">Загружаем заявки и приглашения…</p>
          : query.isError ? (
            <div>
              <p className="field-error" role="alert">{apiErrorMessage(query.error)}</p>
              <button type="button" className="btn secondary small" onClick={() => query.refetch()}>Повторить</button>
            </div>
          ) : (
            <>
              <ApplicationRows items={query.data.items} showTeam={!teamId} />
              <CatalogPagination data={query.data} onPageChange={setPage} />
            </>
          )}
      </div>
    </>
  )
}

export function TeamApplicationPanel({ team, viewerId, selectedRole, selection }: {
  team: TeamDetail; viewerId: number; selectedRole?: number; selection: number
}) {
  const canManage = team.myRole === "OWNER" || team.myRole === "ADMIN"
  const canApply = !team.myRole && team.recruitmentOpen && team.openRoles.some((role) => role.slots > 0)
  const pending = useTeamApplications(canApply ? viewerId : undefined, { status: ApplicationStatus.PENDING, limit: 1 }, team.id)

  return (
    <section className="entity-section" id="team-applications">
      <h2>{canManage ? "Заявки и приглашения команды" : "Мои заявки и приглашения"}</h2>
      {canManage && <ApplicationForm team={team} viewerId={viewerId} invite />}
      {canApply && pending.data?.total === 0 && (
        <ApplicationForm key={selection} team={team} viewerId={viewerId} invite={false} selectedRole={selectedRole} />
      )}
      <ApplicationList viewerId={viewerId} teamId={team.id} />
    </section>
  )
}

export default function TeamApplications({ applicationId }: { applicationId?: number }) {
  const viewer = useViewer()
  const path = applicationId ? `/teams/applications?applicationId=${applicationId}` : "/teams/applications"
  return (
    <BrowseLayout title="Заявки и приглашения" back="/teams">
      <section className="project-detail">
        <h1 className="text-2xl font-semibold">Заявки и приглашения в команды</h1>
        {!viewer ? <Link className="btn primary mt-4" href={loginUrl(path)}>Войти</Link> : (
          <>
            {applicationId && <Link className="btn secondary my-4" href="/teams/applications">Все заявки и приглашения</Link>}
            <ApplicationList key={`${viewer.id}-${applicationId ?? "all"}`} viewerId={viewer.id} applicationId={applicationId} />
          </>
        )}
      </section>
    </BrowseLayout>
  )
}
