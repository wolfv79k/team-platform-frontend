"use client"

import "@/app/styles/catalog.css"
import "@/app/styles/catalog-details.css"
import "@/app/styles/forms.css"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useEffect, useState, type FormEvent } from "react"
import axios from "axios"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { ArrowUpRight, CalendarDays, MapPin, Plus, Search, Trophy } from "lucide-react"
import { hackathonsApi } from "@/services/hackathons.api"
import { teamsApi } from "@/services/teams.api"
import { apiErrorMessage } from "@/services/api-error"
import { BrowseLayout } from "@/shared/components/shared/layout/browse-layout"
import { useViewer } from "@/shared/components/shared/layout/viewer-provider"
import { allCollectionPages } from "@/shared/lib/collection-queries"
import { teamKeys } from "@/shared/lib/team-queries"
import { httpUrl, loginUrl } from "@/shared/lib/project-display"
import type { CreateHackathonInput, HackathonView } from "@/types/api"
import { Tag } from "./catalog-tags"
import { FormField, FormHeading, FormSection, ProjectFormFooter } from "./project-form-fields"
import { CatalogPagination } from "./catalog-pagination"
import { PhotoCover } from "./catalog-media"
import { CoverManager } from "./cover-manager"

const dateTime = new Intl.DateTimeFormat("ru-RU", {
  dateStyle: "long",
  timeStyle: "short",
  timeZone: "Europe/Moscow",
})
const dateOnly = new Intl.DateTimeFormat("ru-RU", {
  day: "numeric",
  month: "short",
  year: "numeric",
  timeZone: "Europe/Moscow",
})
const dayFormat = new Intl.DateTimeFormat("ru-RU", { day: "numeric", timeZone: "Europe/Moscow" })
const monthFormat = new Intl.DateTimeFormat("ru-RU", { month: "short", timeZone: "Europe/Moscow" })
const keys = {
  list: ["hackathons", "list"] as const,
  detail: (id: number) => ["hackathons", "detail", id] as const,
}
const eventPath = (id: number) => `/events/${id}`
function useCurrentTime() {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 30_000)
    return () => clearInterval(timer)
  }, [])
  return now
}
function eventStatus(hackathon: HackathonView, now: number) {
  if (Date.parse(hackathon.endDate) <= now) return "Завершён"
  if (Date.parse(hackathon.startDate) <= now) return "Идёт сейчас"
  return Date.parse(hackathon.registrationDeadline) <= now
    ? "Регистрация закрыта"
    : "Регистрация открыта"
}

function HackathonCard({ item, now }: { item: HackathonView; now: number }) {
  const start = new Date(item.startDate)
  const status = eventStatus(item, now)
  const cover = httpUrl(item.coverImageUrl)
  return (
    <article className={`entity-row event-row grid! gap-4! sm:gap-5! grid-cols-[60px_minmax(0,1fr)]!${cover ? " sm:grid-cols-[60px_minmax(0,1fr)_clamp(128px,22vw,230px)]!" : ""}`}>
      {cover && (
        <figure className="cover-frame col-span-full sm:col-span-1 sm:col-start-3 sm:row-start-1 sm:self-start">
          <PhotoCover photo={{ src: cover, width: 640, height: 360, alt: item.name }} />
        </figure>
      )}
      <time className="date-tile" dateTime={item.startDate}>
        <span>{monthFormat.format(start)}</span>
        <strong>{dayFormat.format(start)}</strong>
      </time>
      <div className="entity-row-content">
        <div className="entity-row-title">
          <h2 className="catalog-entry-title">
            <Link href={eventPath(item.id)}>{item.name}</Link>
          </h2>
          <Tag tone={status === "Регистрация открыта" ? "blue" : ""}>{status}</Tag>
        </div>
        <div className="event-metadata">
          <span>
            <CalendarDays size={15} />
            {dateOnly.formatRange(start, new Date(item.endDate))}
          </span>
          {item.location && (
            <span>
              <MapPin size={15} />
              {item.location}
            </span>
          )}
        </div>
        <p className="catalog-excerpt mt-2">{item.description || "Подробности хакатона"}</p>
        <div className="entity-row-footer">
          <span className="reading">
            Регистрация до {dateTime.format(new Date(item.registrationDeadline))}
          </span>
          <Link href={eventPath(item.id)}>
            Подробнее <ArrowUpRight size={13} className="inline" />
          </Link>
        </div>
      </div>
    </article>
  )
}

export function HackathonCatalog() {
  const viewer = useViewer()
  const [search, setSearch] = useState("")
  const [filter, setFilter] = useState("all")
  const [page, setPage] = useState(1)
  const query = useQuery({
    queryKey: keys.list,
    queryFn: ({ signal }) => allCollectionPages((params) => hackathonsApi.list(params, signal)),
  })
  const now = useCurrentTime()
  const items = (query.data?.items ?? []).filter((item) => {
    const matches = item.name
      .toLocaleLowerCase("ru-RU")
      .includes(search.trim().toLocaleLowerCase("ru-RU"))
    return (
      matches &&
      (filter === "all" ||
        (filter === "open" && Date.parse(item.registrationDeadline) > now) ||
        (filter === "past" && Date.parse(item.endDate) <= now))
    )
  })
  items.sort((a, b) => {
    const aPast = Date.parse(a.endDate) <= now
    const bPast = Date.parse(b.endDate) <= now
    if (aPast !== bPast) return aPast ? 1 : -1
    const byStart = Date.parse(a.startDate) - Date.parse(b.startDate)
    return aPast ? -byStart : byStart
  })
  const size = 12
  const currentPage = Math.min(page, Math.max(1, Math.ceil(items.length / size)))
  return (
    <BrowseLayout title="События">
      <section className="catalog-head">
        <h1>События</h1>
        <p>Участвуй в хакатонах, находи новые возможности для своей команды.</p>
        <div className="catalog-actions flex-wrap">
          <label className="searchbox">
            <Search size={17} />
            <input
              type="search"
              aria-label="Поиск по событиям"
              placeholder="Найти хакатон"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />
          </label>
          {viewer?.role === "ADMIN" && (
            <Link className="btn primary" href="/events/new">
              <Plus size={16} /> Создать хакатон
            </Link>
          )}
        </div>
        <div className="catalog-filters">
          {[
            ["all", "Все события"],
            ["open", "Открыта регистрация"],
            ["past", "Завершённые"],
          ].map(([value, label]) => (
            <button
              type="button"
              key={value}
              aria-pressed={filter === value}
              className={`filter${filter === value ? " active" : ""}`}
              onClick={() => {
                setFilter(value)
                setPage(1)
              }}
            >
              {label}
            </button>
          ))}
        </div>
      </section>
      <section className="catalog-list" aria-live="polite">
        {query.isPending ? (
          <div className="empty-tab">Загружаем события…</div>
        ) : query.isError ? (
          <div className="empty-tab">
            <h2>Не удалось загрузить события</h2>
            <p>{apiErrorMessage(query.error)}</p>
            <button className="btn secondary" onClick={() => query.refetch()}>
              Повторить
            </button>
          </div>
        ) : items.length ? (
          <>
            <div className="grid gap-1">
              {items.slice((currentPage - 1) * size, currentPage * size).map((item) => (
                <HackathonCard item={item} now={now} key={item.id} />
              ))}
            </div>
            <CatalogPagination
              data={{ page: currentPage, limit: size, total: items.length }}
              onPageChange={setPage}
            />
          </>
        ) : (
          <div className="empty-tab">
            <Trophy size={28} />
            <h2>События не найдены</h2>
            <button
              className="btn secondary"
              onClick={() => {
                setSearch("")
                setFilter("all")
                setPage(1)
              }}
            >
              Сбросить фильтры
            </button>
          </div>
        )}
      </section>
    </BrowseLayout>
  )
}

function Registration({ hackathon, now }: { hackathon: HackathonView; now: number }) {
  const viewer = useViewer()
  const client = useQueryClient()
  const [teamId, setTeamId] = useState("")
  const open = Date.parse(hackathon.registrationDeadline) > now
  const query = useQuery({
    queryKey: [...teamKeys.mine(viewer?.id), "all"],
    queryFn: ({ signal }) => allCollectionPages((params) => teamsApi.mine(params, signal)),
    enabled: !!viewer && open,
  })
  const key = ["hackathons", "registration", viewer?.id, hackathon.id, teamId] as const
  const confirmation = useQuery({
    queryKey: key,
    queryFn: () => false,
    enabled: false,
    initialData: false,
    staleTime: Infinity,
    gcTime: Infinity,
  })
  const register = useMutation({
    mutationFn: async (id: number) => {
      try {
        await hackathonsApi.register(hackathon.id, id)
      } catch (error) {
        if (!(
          axios.isAxiosError(error) &&
          error.response?.status === 409 &&
          apiErrorMessage(error) === "Вы уже записаны на этот хакатон"
        ))
          throw error
      }
    },
    onSuccess: (_, id) => {
      client.setQueryData(
        ["hackathons", "registration", viewer?.id, hackathon.id, String(id)],
        true,
      )
      void client.invalidateQueries({ queryKey: keys.detail(hackathon.id) })
    },
  })
  if (!open) return <Tag>Регистрация закрыта</Tag>
  if (!viewer)
    return (
      <Link className="btn primary" href={loginUrl(eventPath(hackathon.id))}>
        Войти, чтобы зарегистрироваться
      </Link>
    )
  if (query.isPending)
    return (
      <p role="status" className="reading">
        Загружаем твои команды…
      </p>
    )
  if (query.isError)
    return (
      <div className="grid gap-2">
        <p className="field-error">{apiErrorMessage(query.error)}</p>
        <button className="btn secondary" onClick={() => query.refetch()}>
          Повторить
        </button>
      </div>
    )
  if (!query.data.items.length)
    return (
      <div className="grid gap-2">
        <p className="reading">Для регистрации нужна команда, капитаном которой ты являешься.</p>
        <Link className="btn secondary" href="/teams">
          Мои команды
        </Link>
      </div>
    )
  return (
    <div className="project-inline-form">
      <div className="field">
        <label htmlFor="hackathon-team">Выбери свою команду</label>
        <select
          id="hackathon-team"
          value={teamId}
          disabled={register.isPending}
          onChange={(e) => {
            setTeamId(e.target.value)
            register.reset()
          }}
        >
          <option value="">Выбрать команду</option>
          {query.data.items.map((team) => (
            <option key={team.id} value={team.id}>
              {team.name}
            </option>
          ))}
        </select>
      </div>
      <button
        className="btn primary"
        type="button"
        disabled={!teamId || register.isPending || confirmation.data}
        onClick={() => register.mutate(Number(teamId))}
      >
        {register.isPending
          ? "Регистрируем…"
          : confirmation.data
            ? "Команда зарегистрирована"
            : "Зарегистрировать команду"}
      </button>
      {confirmation.data && (
        <p className="reading mt-2" role="status">
          Регистрация команды подтверждена.
        </p>
      )}
      {register.isError && (
        <p className="field-error mt-2" role="alert">
          {apiErrorMessage(register.error)}
        </p>
      )}
    </div>
  )
}

export function HackathonPage({ id }: { id: number }) {
  const viewer = useViewer()
  const client = useQueryClient()
  const refreshCover = () => client.invalidateQueries({ queryKey: ["hackathons"] })
  const now = useCurrentTime()
  const query = useQuery({
    queryKey: keys.detail(id),
    queryFn: ({ signal }) => hackathonsApi.get(id, signal),
  })
  const item = query.data
  const status = item && eventStatus(item, now)
  const organizerUrl = httpUrl(item?.organizerUrl)
  const cover = httpUrl(item?.coverImageUrl)
  return (
    <BrowseLayout title={item?.name || "События"} back="/events">
      {query.isPending ? (
        <div className="empty-tab">Загружаем хакатон…</div>
      ) : query.isError ? (
        <div className="empty-tab">
          <h2>Не удалось открыть событие</h2>
          <p>{apiErrorMessage(query.error)}</p>
          <button className="btn secondary" onClick={() => query.refetch()}>
            Повторить
          </button>
        </div>
      ) : item && (
        <article className="entity-detail detail-page">
          <header className="detail-hero">
            {cover && (
              <figure className="cover-frame">
                <PhotoCover photo={{ src: cover, width: 1600, height: 900, alt: item.name }} />
              </figure>
            )}
            <div className="entity-heading detail-hero-content">
              <span className="entity-mark" aria-hidden="true">
                <Trophy size={25} />
              </span>
              <div>
                <h1>{item.name}</h1>
                <div className="detail-meta">
                  <span>Хакатон</span>
                  <Tag tone={status === "Регистрация открыта" ? "blue" : ""}>{status}</Tag>
                </div>
              </div>
            </div>
          </header>
          <div className="detail-columns">
            <div className="detail-content">
              <section className="entity-section">
                <h2>О событии</h2>
                <p className="reading whitespace-pre-wrap">
                  {item.description || "Описание пока не добавлено."}
                </p>
              </section>
              {viewer?.role === "ADMIN" && (
                <CoverManager title="Обложка события" images={cover ? [cover] : []}
                  onUpload={async (file) => { await hackathonsApi.uploadCover(id, file); await refreshCover() }}
                  onRemove={async () => { await hackathonsApi.removeCover(id); await refreshCover() }} />
              )}
              <section className="entity-section">
                <h2>Время и место</h2>
                <dl className="event-schedule">
                  <div>
                    <dt>Начало</dt>
                    <dd><time dateTime={item.startDate}>{dateTime.format(new Date(item.startDate))}</time> (МСК)</dd>
                  </div>
                  <div>
                    <dt>Окончание</dt>
                    <dd><time dateTime={item.endDate}>{dateTime.format(new Date(item.endDate))}</time> (МСК)</dd>
                  </div>
                  <div>
                    <dt>Дедлайн регистрации</dt>
                    <dd><time dateTime={item.registrationDeadline}>{dateTime.format(new Date(item.registrationDeadline))}</time> (МСК)</dd>
                  </div>
                  {item.location && (
                    <div>
                      <dt>Место</dt>
                      <dd>{item.location}</dd>
                    </div>
                  )}
                </dl>
                {organizerUrl && (
                  <a
                    href={organizerUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="btn secondary detail-actions"
                  >
                    Сайт организатора <ArrowUpRight size={15} aria-hidden="true" />
                  </a>
                )}
              </section>
            </div>
            <aside className="detail-sidebar" aria-label="Участие в событии">
              <section className="entity-section">
                <h2>Регистрация команды</h2>
                <Registration hackathon={item} now={now} />
              </section>
            </aside>
          </div>
        </article>
      )}
    </BrowseLayout>
  )
}

export function HackathonForm() {
  const viewer = useViewer()
  const client = useQueryClient()
  const router = useRouter()
  const [error, setError] = useState("")
  const mutation = useMutation({
    mutationFn: (fields: CreateHackathonInput) => hackathonsApi.create(fields),
    onSuccess: async (item) => {
      client.setQueryData(keys.detail(item.id), item)
      await client.invalidateQueries({ queryKey: keys.list })
      router.replace(eventPath(item.id))
    },
  })
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const value = (name: string) => String(data.get(name) ?? "").trim()
    const moscowDate = (name: string) => new Date(value(name) + "+03:00")
    const start = moscowDate("startDate")
    const end = moscowDate("endDate")
    const deadline = moscowDate("registrationDeadline")
    if (!value("name") || [start, end, deadline].some((date) => !Number.isFinite(date.getTime()))) {
      setError("Заполни название и все даты.")
      return
    }
    if (end <= start || deadline > start) {
      setError("Окончание должно быть позже начала, дедлайн — не позже начала.")
      return
    }
    if (value("organizerUrl") && !httpUrl(value("organizerUrl"))) {
      setError("Укажи корректную ссылку организатора.")
      return
    }
    setError("")
    mutation.mutate({
      name: value("name"),
      description: value("description") || undefined,
      location: value("location") || undefined,
      organizerUrl: value("organizerUrl") || undefined,
      startDate: start.toISOString(),
      endDate: end.toISOString(),
      registrationDeadline: deadline.toISOString(),
    })
  }
  return (
    <BrowseLayout title="Создание хакатона" back="/events">
      {viewer?.role !== "ADMIN" ? (
        <div className="empty-tab">
          <h2>Создавать хакатоны могут администраторы</h2>
          <Link className="btn secondary" href="/events">
            К событиям
          </Link>
        </div>
      ) : (
        <form className="project-form" onSubmit={submit}>
          <FormHeading
            icon={Trophy}
            title="Новый хакатон"
            description="Публикация события для команд платформы."
          />
          <fieldset disabled={mutation.isPending} className="min-w-0">
            <FormSection title="Основная информация">
              <FormField name="name" label="Название" required max={255} />
              <FormField name="description" label="Описание" rows={6} />
              <FormField name="location" label="Место проведения" max={255} />
              <FormField name="organizerUrl" label="Ссылка организатора" type="url" max={500} />
            </FormSection>
            <FormSection title="Даты" description="Укажите даты и время по Москве (UTC+3).">
              <FormField name="startDate" label="Начало" type="datetime-local" required />
              <FormField name="endDate" label="Окончание" type="datetime-local" required />
              <FormField
                name="registrationDeadline"
                label="Дедлайн регистрации"
                type="datetime-local"
                required
              />
            </FormSection>
          </fieldset>
          <ProjectFormFooter
            back="/events"
            submitLabel="Создать хакатон"
            pending={mutation.isPending}
            error={error || (mutation.isError ? apiErrorMessage(mutation.error) : "")}
          />
        </form>
      )}
    </BrowseLayout>
  )
}
