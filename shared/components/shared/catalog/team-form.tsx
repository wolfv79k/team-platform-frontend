"use client"

import "@/app/styles/forms.css"
import Link from "next/link"
import { useState, type FormEvent } from "react"
import { useRouter } from "next/navigation"
import { useMutation, useQueryClient } from "@tanstack/react-query"
import { Pencil, Users } from "lucide-react"
import { BrowseLayout } from "@/shared/components/shared/layout/browse-layout"
import { useViewer } from "@/shared/components/shared/layout/viewer-provider"
import { apiErrorMessage } from "@/services/api-error"
import { teamsApi } from "@/services/teams.api"
import { loginUrl } from "@/shared/lib/project-display"
import { formValue } from "@/shared/lib/project-form-submit"
import { invalidateTeams, teamKeys, useTeam } from "@/shared/lib/team-queries"
import type { TeamDetail, TeamInput } from "@/types/api"
import { FormField, FormHeading, FormSection, ProjectFormFooter } from "./project-form-fields"

function TeamEditor({ viewerId, team }: { viewerId: number; team?: TeamDetail }) {
  const router = useRouter()
  const client = useQueryClient()
  const [error, setError] = useState("")
  const back = team ? `/teams/${team.id}` : "/teams"
  const mutation = useMutation({
    mutationFn: (input: TeamInput) =>
      team ? teamsApi.update(team.id, input) : teamsApi.create(input),
    onSuccess: (saved) => {
      client.setQueryData(teamKeys.detail(viewerId, saved.id), saved)
      void invalidateTeams(client)
      router.replace(`/teams/${saved.id}`)
    },
  })

  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (mutation.isPending || mutation.isSuccess) return

    const data = new FormData(event.currentTarget)
    const name = formValue(data, "name")
    if (!name || [...name].length > 100) {
      setError("Укажи название команды до 100 символов.")
      return
    }

    setError("")
    mutation.mutate({ name, description: formValue(data, "description") || null })
  }

  return (
    <form className="project-form" onSubmit={submit}>
      <FormHeading
        icon={team ? Pencil : Users}
        title={team ? "Редактировать команду" : "Создать команду"}
        description="Объедини людей для совместной работы и участия в хакатонах."
      />
      <fieldset className="project-form-content" disabled={mutation.isPending || mutation.isSuccess}>
        <FormSection title="Основная информация">
          <FormField
            name="name"
            label="Название команды"
            required
            initial={team?.name}
            placeholder="Как вас будут знать"
          />
          <FormField
            name="description"
            label="О команде"
            rows={5}
            initial={team?.description}
            placeholder="Чем занимается команда"
          />
        </FormSection>
      </fieldset>
      <ProjectFormFooter
        back={back}
        submitLabel={team ? "Сохранить изменения" : "Создать команду"}
        pending={mutation.isPending || mutation.isSuccess}
        error={error || (mutation.isError ? apiErrorMessage(mutation.error) : "")}
      />
    </form>
  )
}

export default function TeamForm({ id }: { id?: number }) {
  const viewer = useViewer()
  const query = useTeam(viewer?.id, id)
  const editing = id !== undefined
  return (
    <BrowseLayout
      title={editing ? "Редактирование команды" : "Команды › Создание"}
      back={editing ? `/teams/${id}` : "/teams"}
    >
      {!viewer ? (
        <div className="empty-tab">
          <h1>{editing ? "Редактирование команды" : "Создание команды"}</h1>
          <p>Войди, чтобы продолжить.</p>
          <Link className="btn primary" href={loginUrl(editing ? `/teams/${id}/edit` : "/teams/new")}>
            Войти
          </Link>
        </div>
      ) : editing && query.isPending ? (
        <div className="empty-tab" role="status">Загружаем команду…</div>
      ) : editing && query.isError ? (
        <div className="empty-tab">
          <h1>Не удалось открыть команду</h1>
          <p role="alert">{apiErrorMessage(query.error)}</p>
          <button type="button" className="btn secondary" onClick={() => query.refetch()}>
            Повторить
          </button>
        </div>
      ) : (
        editing && query.data?.myRole !== "OWNER" && query.data?.myRole !== "ADMIN" ? (
          <div className="empty-tab">
            <h1>Редактирование команды</h1>
            <p role="alert">Действие доступно руководству команды</p>
          </div>
        ) : <TeamEditor key={id ?? "new"} viewerId={viewer.id} team={query.data} />
      )}
    </BrowseLayout>
  )
}
