
"use client"

import Link from "next/link"
import { useState } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { projectsApi } from "@/services/projects.api"
import { teamsApi } from "@/services/teams.api"
import { apiErrorMessage } from "@/services/api-error"
import { levelLabels, loginUrl } from "@/shared/lib/project-display"
import { allCollectionPages } from "@/shared/lib/collection-queries"
import { useSkills, useRoles } from "@/shared/lib/project-queries"
import { invalidateTeams, teamRoleLabels } from "@/shared/lib/team-queries"
import { publicProfilePath } from "@/shared/lib/profile-routes"
import { ProfileAvatar } from "@/shared/components/shared/profile/profile-media"
import { SkillLevel } from "@/types/enums"
import type { TeamDetail, TeamMemberRole, TeamPosition } from "@/types/api"
import { Tag } from "./catalog-tags"

function useTeamChange<T>(change: (input: T) => Promise<unknown>) {
  const client = useQueryClient()
  return useMutation({ mutationFn: change, onSuccess: () => invalidateTeams(client) })
}

function TeamError({ error }: { error: unknown }) {
  return error ? <p className="field-error" role="alert">{apiErrorMessage(error)}</p> : null
}

type Member = TeamDetail["teamMembers"][number]

function MemberRow({ member, team, viewerId }: { member: Member; team: TeamDetail; viewerId?: number }) {
  const { user, role, contribution } = member
  const name = user.name || user.username
  const profile = publicProfilePath(user.username)
  const isOwner = user.id === team.captainId
  const isSelf = viewerId === user.id
  const ownerCanManage = team.myRole === "OWNER" && !isOwner
  const canRemove = !isOwner && (isSelf || ownerCanManage || (team.myRole === "ADMIN" && role === "MEMBER"))
  const mutation = useTeamChange((action: TeamMemberRole | "remove") => action === "remove"
    ? teamsApi.removeMember(team.id, isSelf ? "me" : user.id)
    : teamsApi.memberRole(team.id, user.id, action))
  return (
    <li className="project-member-item">
      <div className="member-row">
        <ProfileAvatar name={name} url={user.avatarUrl} size={36} />
        <div className="min-w-0 break-words">
          {profile ? <Link href={profile}><strong>{name}</strong></Link> : <strong>{name}</strong>}
          <small>{teamRoleLabels[isOwner ? "OWNER" : role]}</small>
        </div>
      </div>
      {contribution && <p className="reading whitespace-pre-wrap break-words">{contribution}</p>}
      {ownerCanManage && (
        <div className="field">
          <label htmlFor={`team-member-${user.id}`}>Роль участника</label>
          <select id={`team-member-${user.id}`} aria-label={`Роль: ${name}`} value={role} disabled={mutation.isPending}
            onChange={(event) => mutation.mutate(event.target.value as "ADMIN" | "MEMBER")}>
            <option value="MEMBER">Участник</option>
            <option value="ADMIN">Администратор</option>
          </select>
        </div>
      )}
      {(canRemove || ownerCanManage) && (
        <div className="project-action-row flex-wrap">
          {ownerCanManage && (
            <button type="button" className="btn secondary small" disabled={mutation.isPending}
              onClick={() => {
                if (window.confirm(`Передать владение командой пользователю ${name}? Ты станешь администратором.`)) mutation.mutate("OWNER")
              }}>Передать владение</button>
          )}
          {canRemove && (
            <button type="button" className="btn secondary small" disabled={mutation.isPending}
              onClick={() => {
                if (window.confirm(isSelf ? "Выйти из команды?" : `Исключить из команды: ${name}?`)) mutation.mutate("remove")
              }}>{isSelf ? "Выйти из команды" : "Исключить"}</button>
          )}
        </div>
      )}
      <TeamError error={mutation.error} />
    </li>
  )
}

function Contribution({ teamId, contribution }: { teamId: number; contribution: string | null }) {
  const [editing, setEditing] = useState(false)
  const mutation = useTeamChange((text: string) => teamsApi.contribution(teamId, text.trim() || null))
  return (
    <div className="mt-4">
      {!editing ? <button className="btn secondary small" onClick={() => setEditing(true)}>Изменить мой вклад</button> : (
        <form className="project-inline-form" onSubmit={(event) => {
          event.preventDefault()
          const value = new FormData(event.currentTarget).get("contribution")
          mutation.mutate(String(value ?? ""), { onSuccess: () => setEditing(false) })
        }}>
          <div className="field">
            <label htmlFor="team-contribution">Мой вклад</label>
            <textarea id="team-contribution" name="contribution" rows={3} maxLength={5000} defaultValue={contribution ?? ""} />
          </div>
          <div className="project-action-row flex-wrap">
            <button className="btn primary small" disabled={mutation.isPending}>Сохранить</button>
            <button type="button" className="btn secondary small" onClick={() => setEditing(false)}>Отмена</button>
          </div>
          <TeamError error={mutation.error} />
        </form>
      )}
    </div>
  )
}

export function TeamRoster({ team, viewerId }: { team: TeamDetail; viewerId?: number }) {
  const own = team.teamMembers.find((member) => member.userId === viewerId)
  const members = [...team.teamMembers].sort((a, b) => Number(b.userId === team.captainId) - Number(a.userId === team.captainId))
  return (
    <aside className="detail-sidebar" aria-label="Состав команды">
      <section className="entity-section">
        <h2>Участники</h2>
        <ul className="grid gap-3">
          {members.map((member) => <MemberRow member={member} team={team} viewerId={viewerId} key={member.userId} />)}
        </ul>
        {own && <Contribution teamId={team.id} contribution={own.contribution} />}
      </section>
    </aside>
  )
}

function PositionFields({ position }: { position?: TeamPosition }) {
  return (
    <>
      <div className="field">
        <label htmlFor="team-role-slots">Свободные места</label>
        <input id="team-role-slots" name="slots" type="number" min={0} max={100} step={1} required defaultValue={position?.slots ?? 1} />
      </div>
      <div className="field">
        <label htmlFor="team-role-description">Описание позиции</label>
        <textarea id="team-role-description" name="description" rows={3} maxLength={3000} defaultValue={position?.description ?? ""} />
      </div>
      <p className="reading">Укажи 0 мест, чтобы закрыть позицию.</p>
    </>
  )
}

export function TeamPositions({ team, canManage, signedIn, onApply }: {
  team: TeamDetail; canManage: boolean; signedIn: boolean; onApply: (roleId: number) => void
}) {
  const roles = useRoles(canManage)
  const [editing, setEditing] = useState("")
  const roster = useTeamChange((open: boolean) => teamsApi.update(team.id, { recruitmentOpen: open }))
  const position = useTeamChange(({ roleId, slots, description }: { roleId: number; slots: number; description: string | null }) =>
    teamsApi.setRole(team.id, roleId, { slots, description }))
  const picked = team.openRoles.find((item) => item.roleId === Number(editing))
  const visible = team.openRoles.filter((item) => canManage || (team.recruitmentOpen && item.slots > 0))

  return (
    <section className="entity-section">
      <div className="flex-between flex-wrap gap-2">
        <h2>Открытые позиции</h2>
        {canManage && (
          <button type="button" className="btn secondary small" disabled={roster.isPending}
            onClick={() => roster.mutate(!team.recruitmentOpen)}>{team.recruitmentOpen ? "Закрыть набор" : "Открыть набор"}</button>
        )}
      </div>
      {!team.recruitmentOpen && <p className="reading">Набор закрыт.</p>}
      {team.recruitmentOpen && !visible.length && <p className="reading">Открытых позиций пока нет.</p>}
      <TeamError error={roster.error} />
      <div className="grid gap-3">
        {visible.map(({ role, roleId, slots, description }) => (
          <article className="project-member-item" key={roleId}>
            <div className="flex-between flex-wrap gap-2">
              <strong>{role.name}</strong>
              <Tag tone={slots > 0 && team.recruitmentOpen ? "green" : ""}>{slots > 0 ? `Мест: ${slots}` : "Закрыта"}</Tag>
            </div>
            {description && <p className="reading whitespace-pre-wrap break-words">{description}</p>}
            {canManage && <button className="btn secondary small" type="button" onClick={() => setEditing(String(roleId))}>Изменить позицию</button>}
            {!team.myRole && team.recruitmentOpen && slots > 0 && (
              signedIn ? <a className="btn primary small" href="#team-applications" onClick={() => onApply(roleId)}>Откликнуться</a>
                : <Link className="btn secondary small" href={loginUrl(`/teams/${team.id}`)}>Войти и откликнуться</Link>
            )}
          </article>
        ))}
      </div>
      {canManage && (
        <form className="project-inline-form" onSubmit={(event) => {
          event.preventDefault()
          const data = new FormData(event.currentTarget)
          const roleId = Number(editing)
          if (!roleId) return
          position.mutate({ roleId, slots: Number(data.get("slots")), description: String(data.get("description") ?? "").trim() || null },
            { onSuccess: () => setEditing("") })
        }}>
          <h3>{picked ? "Редактирование позиции" : "Добавить позицию"}</h3>
          <fieldset className="grid gap-3" disabled={position.isPending}>
            <div className="field">
              <label htmlFor="team-open-role">Роль</label>
              <select id="team-open-role" value={editing} required onChange={(event) => setEditing(event.target.value)}>
                <option value="">Выбери роль</option>
                {roles.data?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </select>
            </div>
            <PositionFields key={editing} position={picked} />
            <button className="btn primary small justify-self-start" disabled={!editing}>Сохранить позицию</button>
          </fieldset>
          <TeamError error={roles.error || position.error} />
        </form>
      )}
    </section>
  )
}

export function TeamSkills({ team, canManage }: { team: TeamDetail; canManage: boolean }) {
  const skills = useSkills(canManage)
  const [skillId, setSkillId] = useState("")
  const [level, setLevel] = useState(SkillLevel.BEGINNER)
  const selected = team.teamSkills.find(({ skill }) => skill.id === Number(skillId))
  const mutation = useTeamChange((input: { id: number; level?: SkillLevel }) => input.level
    ? teamsApi.setSkill(team.id, input.id, input.level)
    : teamsApi.removeSkill(team.id, input.id))
  return (
    <section className="entity-section">
      <h2>Навыки команды</h2>
      {!team.teamSkills.length && <p className="reading">Навыки пока не указаны.</p>}
      {team.teamSkills.map(({ skill, skillLevel }) => (
        <div className="project-relation-row" key={skill.id}>
          <div><strong>{skill.name}</strong><small>{levelLabels[skillLevel]}</small></div>
          {canManage && <button className="btn secondary small" type="button" disabled={mutation.isPending}
            aria-label={`Удалить навык ${skill.name}`} onClick={() => mutation.mutate({ id: skill.id })}>Удалить</button>}
        </div>
      ))}
      {canManage && (
        <form className="project-inline-form" onSubmit={(event) => {
          event.preventDefault()
          if (skillId) mutation.mutate({ id: Number(skillId), level }, { onSuccess: () => setSkillId("") })
        }}>
          <fieldset className="grid gap-3" disabled={mutation.isPending}>
            <div className="field">
              <label htmlFor="team-skill">Навык</label>
              <select id="team-skill" value={skillId} required onChange={(event) => {
                setSkillId(event.target.value)
                setLevel(team.teamSkills.find(({ skill }) => skill.id === Number(event.target.value))?.skillLevel ?? SkillLevel.BEGINNER)
              }}>
                <option value="">Выбери навык</option>
                {skills.data?.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
              </select>
            </div>
            <div className="field">
              <label htmlFor="team-skill-level">Уровень</label>
              <select id="team-skill-level" value={level} onChange={(event) => setLevel(event.target.value as SkillLevel)}>
                {Object.entries(levelLabels).map(([id, name]) => <option value={id} key={id}>{name}</option>)}
              </select>
            </div>
            <button className="btn primary small justify-self-start" disabled={!skillId}>{selected ? "Обновить навык" : "Добавить навык"}</button>
          </fieldset>
          <TeamError error={skills.error || mutation.error} />
        </form>
      )}
    </section>
  )
}

export function TeamProjects({ team, viewerId, canManage }: { team: TeamDetail; viewerId?: number; canManage: boolean }) {
  const [selected, setSelected] = useState("")
  const options = useQuery({
    queryKey: ["projects", "mine", viewerId, "team-options"],
    queryFn: ({ signal }) => allCollectionPages((params) => projectsApi.mine(params, signal)),
    enabled: canManage && viewerId !== undefined,
  })
  const available = options.data?.items.filter((project) => project.authorId === viewerId && !team.projects.some(({ id }) => id === project.id))
  const mutation = useTeamChange(({ projectId, linked }: { projectId: number; linked: boolean }) => linked
    ? teamsApi.linkProject(team.id, projectId)
    : teamsApi.unlinkProject(team.id, projectId))
  return (
    <section className="entity-section">
      <h2>Связанные проекты</h2>
      {!team.projects.length && <p className="reading">У команды пока нет связанных проектов.</p>}
      {team.projects.map(({ id, name }) => (
        <div className="project-relation-row" key={id}>
          <Link className="project-inline-link break-words" href={`/projects/${id}`}>{name}</Link>
          {canManage && (
            <button type="button" className="btn secondary small" disabled={mutation.isPending}
              aria-label={`Отвязать проект ${name}`} onClick={() => mutation.mutate({ projectId: id, linked: false })}>Отвязать</button>
          )}
        </div>
      ))}
      {canManage && options.isPending && <p className="reading" role="status">Загружаем проекты…</p>}
      {canManage && options.isError && <TeamError error={options.error} />}
      {canManage && options.isSuccess && (!available?.length ? <p className="reading">Нет своих проектов, доступных для привязки.</p> : (
        <form className="project-inline-form" onSubmit={(event) => {
          event.preventDefault()
          if (selected) mutation.mutate({ projectId: Number(selected), linked: true }, { onSuccess: () => setSelected("") })
        }}>
          <div className="field">
            <label htmlFor="team-project">Мой проект</label>
            <select id="team-project" value={selected} required onChange={(event) => setSelected(event.target.value)}>
              <option value="">Выбери проект</option>
              {available.map(({ id, name }) => <option value={id} key={id}>{name}</option>)}
            </select>
          </div>
          <button className="btn primary small" disabled={mutation.isPending || !selected}>Привязать проект</button>
        </form>
      ))}
      <TeamError error={mutation.error} />
    </section>
  )
}
