"use client"

import "@/app/styles/notifications.css"
import "@/app/styles/catalog-details.css"
import Link from "next/link"
import { useState } from "react"
import { Dialog } from "@base-ui/react/dialog"
import { Bell, Check, X } from "lucide-react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { notificationsApi } from "@/services/notifications.api"
import { apiErrorMessage } from "@/services/api-error"
import { useViewer } from "./viewer-provider"
import { NotificationType } from "@/types/enums"
import type { NotificationView } from "@/types/api"
import { useTeamDecision } from "@/shared/lib/team-queries"
import { CatalogPagination } from "../catalog/catalog-pagination"

const labels: Record<NotificationType, string> = {
  PROJECT_REQUEST: "Новая заявка в проект",
  PROJECT_INVITATION: "Приглашение в проект",
  PROJECT_ACCEPTED: "Заявка принята",
  PROJECT_DECLINED: "Заявка отклонена",
  TEAM_REQUEST: "Новая заявка в команду",
  TEAM_INVITATION: "Приглашение в команду",
  TEAM_ACCEPTED: "Участие в команде подтверждено",
  TEAM_DECLINED: "Ответ по участию в команде",
  COMMENT: "Новый комментарий",
}
const dateFormat = new Intl.DateTimeFormat("ru-RU", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Moscow",
})

function destination(item: NotificationView) {
  if (item.type === NotificationType.PROJECT_REQUEST && item.projectId)
    return `/projects/${item.projectId}?tab=applications`
  if (
    [
      NotificationType.PROJECT_INVITATION,
      NotificationType.PROJECT_ACCEPTED,
      NotificationType.PROJECT_DECLINED,
    ].includes(item.type)
  )
    return "/projects/applications"
  if (item.type.startsWith("TEAM_"))
    return `/teams/applications?applicationId=${item.entityId}`
  return null
}

export default function NotificationButton({ className = "icon-btn" }: { className?: string }) {
  const viewer = useViewer()
  const client = useQueryClient()
  const [open, setOpen] = useState(false)
  const [unreadOnly, setUnreadOnly] = useState(false)
  const [page, setPage] = useState(1)
  const key = ["notifications", viewer?.id] as const
  const count = useQuery({
    queryKey: [...key, "unread"],
    queryFn: ({ signal }) => notificationsApi.list({ isRead: false, limit: 1 }, signal),
    enabled: !!viewer,
    refetchInterval: 30_000,
  })
  const query = useQuery({
    queryKey: [...key, "list", page, unreadOnly],
    queryFn: ({ signal }) =>
      notificationsApi.list({ page, limit: 10, isRead: unreadOnly ? false : undefined }, signal),
    enabled: !!viewer && open,
    refetchInterval: open ? 30_000 : false,
  })
  const teamDecision = useTeamDecision()
  const read = useMutation({
    mutationFn: (id: number) => notificationsApi.read(id),
    onSuccess: async () => {
      if (unreadOnly && query.data?.items.length === 1 && page > 1) setPage(page - 1)
      await client.invalidateQueries({ queryKey: key })
    },
  })
  if (!viewer) return null
  const unread = count.data?.total ?? 0
  return (
    <Dialog.Root
      open={open}
      onOpenChange={(value) => {
        setOpen(value)
        if (value) {
          setPage(1)
          void query.refetch()
        }
      }}
    >
      <Dialog.Trigger
        render={
          <button
            type="button"
            className={`notification-trigger ${className}`}
            aria-label="Уведомления"
          />
        }
      >
        <Bell size={19} strokeWidth={1.65} />
        {unread > 0 && (
          <span className="notification-badge" aria-label={`Непрочитанных: ${unread}`}>
            {unread > 99 ? "99+" : unread}
          </span>
        )}
      </Dialog.Trigger>
      <Dialog.Portal>
        <Dialog.Backdrop className="notification-backdrop" />
        <Dialog.Popup className="site-surface notification-dialog">
          <header className="notification-heading">
            <div>
              <Dialog.Title>Уведомления</Dialog.Title>
              <Dialog.Description>
                {count.isPending
                  ? "Загружаем уведомления…"
                  : count.isError
                    ? "Счётчик недоступен"
                    : unread
                      ? `Непрочитанных: ${unread}`
                      : "Все уведомления прочитаны"}
              </Dialog.Description>
            </div>
            <Dialog.Close
              render={
                <button type="button" className="icon-btn" aria-label="Закрыть уведомления" />
              }
            >
              <X size={20} />
            </Dialog.Close>
          </header>
          <div className="notification-filters">
            <button
              type="button"
              className={unreadOnly ? "" : "active"}
              aria-pressed={!unreadOnly}
              onClick={() => {
                setUnreadOnly(false)
                setPage(1)
              }}
            >
              Все
            </button>
            <button
              type="button"
              className={unreadOnly ? "active" : ""}
              aria-pressed={unreadOnly}
              onClick={() => {
                setUnreadOnly(true)
                setPage(1)
              }}
            >
              Непрочитанные
            </button>
          </div>
          <div className="notification-list" aria-live="polite">
            {query.isPending ? (
              <p className="notification-empty">Загружаем уведомления…</p>
            ) : query.isError ? (
              <div className="notification-empty">
                <p>{apiErrorMessage(query.error)}</p>
                <button className="btn secondary small" onClick={() => query.refetch()}>
                  Повторить
                </button>
              </div>
            ) : query.data.items.length ? (
              query.data.items.map((item) => {
                const href = destination(item)
                return (
                  <article
                    className={`notification-item${item.isRead ? "" : " unread"}`}
                    key={item.id}
                  >
                    <div className="notification-item-icon">
                      <Bell size={17} />
                    </div>
                    <div className="notification-content">
                      <h3>{labels[item.type] || "Уведомление"}</h3>
                      {item.text && <p>{item.text}</p>}
                      <time dateTime={item.createdAt}>
                        {dateFormat.format(new Date(item.createdAt))}
                      </time>
                      {item.canDecideTeamApplication && (
                        <div className="project-action-row flex-wrap">
                          <button
                            type="button"
                            className="btn primary small"
                            disabled={teamDecision.isPending}
                            onClick={() => teamDecision.mutate({ id: item.entityId, action: "accept" }, {
                              onSuccess: () => { if (unreadOnly && query.data?.items.length === 1 && page > 1) setPage(page - 1) },
                            })}
                          >
                            Принять
                          </button>
                          <button
                            type="button"
                            className="btn secondary small"
                            disabled={teamDecision.isPending}
                            onClick={() => teamDecision.mutate({ id: item.entityId, action: "decline" }, {
                              onSuccess: () => { if (unreadOnly && query.data?.items.length === 1 && page > 1) setPage(page - 1) },
                            })}
                          >
                            Отклонить
                          </button>
                        </div>
                      )}
                      {teamDecision.isError && teamDecision.variables.id === item.entityId && item.type.startsWith("TEAM_") && (
                        <p className="notification-error" role="alert">{apiErrorMessage(teamDecision.error)}</p>
                      )}
                      {href && (
                        <Link
                          href={href}
                          onClick={() => {
                            if (!item.isRead) read.mutate(item.id)
                            setOpen(false)
                          }}
                        >
                          Открыть
                        </Link>
                      )}
                    </div>
                    {!item.isRead && (
                      <button
                        type="button"
                        className="icon-btn notification-read"
                        aria-label="Отметить прочитанным"
                        title="Отметить прочитанным"
                        disabled={read.isPending}
                        onClick={() => read.mutate(item.id)}
                      >
                        <Check size={17} />
                      </button>
                    )}
                  </article>
                )
              })
            ) : (
              <p className="notification-empty">Уведомлений пока нет.</p>
            )}
          </div>
          {read.isError && (
            <p className="notification-error" role="alert">
              {apiErrorMessage(read.error)}
            </p>
          )}
          {query.data && <CatalogPagination data={query.data} onPageChange={setPage} />}
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  )
}
