
"use client"

import "@/app/styles/catalog-details.css"
import "@/app/styles/notifications.css"
import Link from "next/link"
import { useState } from "react"
import { Dialog } from "@base-ui/react/dialog"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { UserPlus, X } from "lucide-react"
import { apiErrorMessage } from "@/services/api-error"
import { teamsApi } from "@/services/teams.api"
import { useViewer } from "@/shared/components/shared/layout/viewer-provider"
import { loginUrl } from "@/shared/lib/project-display"
import { publicProfilePath } from "@/shared/lib/profile-routes"
import { invalidateTeams, teamKeys } from "@/shared/lib/team-queries"

export default function ProfileTeamInvite({ userId, username, name }: {
  userId: number; username: string; name: string
}) {
  const viewer = useViewer()
  const client = useQueryClient()
  const [open, setOpen] = useState(false)
  const [teamId, setTeamId] = useState("")
  const optionsKey = [...teamKeys.all, "invite-options", viewer?.id, userId] as const
  const options = useQuery({
    queryKey: optionsKey,
    queryFn: ({ signal }) => teamsApi.inviteOptions(userId, signal),
    enabled: open && !!viewer && viewer.id !== userId,
  })
  const team = options.data?.find(({ id }) => String(id) === teamId)
  const invite = useMutation({
    mutationFn: ({ selectedTeam, roleId, message }: { selectedTeam: number; roleId?: number; message?: string }) =>
      teamsApi.invite(selectedTeam, { userId, roleId, message }),
    onSuccess: async () => {
      setTeamId("")
      await invalidateTeams(client)
    },
    onError: () => client.invalidateQueries({ queryKey: optionsKey }),
  })

  if (!viewer) return (
    <Link href={loginUrl(publicProfilePath(username) ?? "/")} className="btn secondary small">
      <UserPlus size={16} aria-hidden="true" /> Пригласить в команду
    </Link>
  )
  if (viewer.id === userId) return null

  return (
    <Dialog.Root open={open} onOpenChange={setOpen}>
      <Dialog.Trigger className="btn primary small">
        <UserPlus size={16} aria-hidden="true" /> Пригласить в команду
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="notification-backdrop" />
        <Dialog.Popup className="site-surface notification-dialog">
          <header className="notification-heading">
            <div className="min-w-0 break-words">
              <Dialog.Title>Пригласить в команду</Dialog.Title>
              <Dialog.Description>{name} (@{username})</Dialog.Description>
            </div>
            <Dialog.Close className="icon-btn" aria-label="Закрыть приглашение"><X size={20} /></Dialog.Close>
          </header>
          {invite.isSuccess && (
            <p className="reading" role="status">Приглашение отправлено. <Link className="project-inline-link" href="/teams/applications">Открыть приглашения</Link></p>
          )}
          {invite.isError && <p className="field-error" role="alert">{apiErrorMessage(invite.error)}</p>}
          {options.isPending ? (
            <p className="reading" role="status">Загружаем команды…</p>
          ) : options.isError ? (
            <>
              <p className="field-error" role="alert">{apiErrorMessage(options.error)}</p>
              <button type="button" className="btn secondary small self-start" onClick={() => options.refetch()}>Повторить</button>
            </>
          ) : options.data.length ? (
            <form className="min-h-0 overflow-auto" onSubmit={(event) => {
              event.preventDefault()
              if (!team || invite.isPending) return
              const data = new FormData(event.currentTarget)
              invite.mutate({
                selectedTeam: team.id,
                roleId: Number(data.get("roleId")) || undefined,
                message: String(data.get("message") ?? "").trim() || undefined,
              })
            }}>
              <fieldset disabled={invite.isPending} className="grid gap-3">
                <div className="field">
                  <label htmlFor="profile-invite-team">Команда</label>
                  <select id="profile-invite-team" required value={team ? teamId : ""} onChange={(event) => {
                    setTeamId(event.target.value)
                    invite.reset()
                  }}>
                    <option value="">Выбери команду</option>
                    {options.data.map(({ id, name }) => <option key={id} value={id}>{name}</option>)}
                  </select>
                </div>
                {team && (
                  <div className="field">
                    <label htmlFor="profile-invite-role">Позиция</label>
                    <select key={team.id} id="profile-invite-role" name="roleId">
                      <option value="">Без привязки к позиции</option>
                      {team.openRoles.map(({ role, slots }) => (
                        <option key={role.id} value={role.id}>{role.name} · мест: {slots}</option>
                      ))}
                    </select>
                  </div>
                )}
                <div className="field">
                  <label htmlFor="profile-invite-message">Сообщение</label>
                  <textarea key={invite.isSuccess ? "sent" : "draft"} id="profile-invite-message" name="message" rows={3} maxLength={3000} />
                </div>
                <button className="btn primary justify-self-start" type="submit" disabled={!team}>Отправить приглашение</button>
              </fieldset>
            </form>
          ) : <p className="reading">Для этого пользователя пока нет доступных команд.</p>}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
