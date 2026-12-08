"use client"
import Link from "next/link"
import { useState, useRef } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { Plus, RefreshCw, Search } from "lucide-react"
import { createAdminHackathon } from "@/app/admin/actions"
import {
  hackathonKey,
  hackathonStatus,
  useAdminHackathons,
  useAdminTime,
} from "@/shared/lib/admin-hackathons"
import { apiErrorMessage } from "@/services/api-error"
import { shortDate } from "@/shared/lib/admin-catalog"

export function HackathonTable() {
  const query = useAdminHackathons()
  const client = useQueryClient()
  const [search, setSearch] = useState("")
  const [showForm, setShowForm] = useState(false)
  const [error, setError] = useState("")
  const [notice, setNotice] = useState("")
  const [busy, setBusy] = useState(false)
  const lock = useRef(false)
  const [filter, setFilter] = useState("all")
  const [page, setPage] = useState(1)
  const now = useAdminTime()
  const rows = (query.data?.items ?? []).filter(
    (item) =>
      [item.name, item.location ?? "", String(item.id)].some((v) =>
        v.toLowerCase().includes(search.trim().toLowerCase()),
      ) &&
      (filter === "all" || hackathonStatus(item, now) === filter),
  )
  const pages = Math.max(1, Math.ceil(rows.length / 15))
  const current = Math.min(page, pages)
  async function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (lock.current) return
    lock.current = true
    setBusy(true)
    setError("")
    try {
      const result = await createAdminHackathon(new FormData(event.currentTarget))
      if (result.error) {
        setError(result.error)
        return
      }
      await client.invalidateQueries({ queryKey: hackathonKey })
      setShowForm(false)
      setNotice("Хакатон опубликован.")
    } catch {
      setError("Не удалось подтвердить результат. Обновите список перед повтором.")
    } finally {
      lock.current = false
      setBusy(false)
    }
  }
  return (
    <>
      <div className="adm-heading">
        <div>
          <h1>Хакатоны</h1>
          <p>Календарь событий и регистраций</p>
        </div>
        <button
          className="adm-btn primary"
          onClick={() => {
            setShowForm(!showForm)
            setError("")
            setNotice("")
          }}
          disabled={busy}
        >
          <Plus size={16} />
          Добавить хакатон
        </button>
      </div>
      {showForm && (
        <section className="adm-panel adm-event-form">
          <form onSubmit={submit}>
            <h2>Новый хакатон</h2>
            <p>Даты и время указываются по Москве (UTC+3).</p>
            <label>
              Название
              <input name="name" required maxLength={255} />
            </label>
            <label>
              Описание
              <textarea name="description" rows={3} />
            </label>
            <div className="adm-form-grid">
              <label>
                Начало
                <input name="startDate" type="datetime-local" required />
              </label>
              <label>
                Окончание
                <input name="endDate" type="datetime-local" required />
              </label>
              <label>
                Дедлайн регистрации
                <input name="registrationDeadline" type="datetime-local" required />
              </label>
            </div>
            <div className="adm-form-grid">
              <label>
                Место проведения
                <input name="location" maxLength={255} />
              </label>
              <label>
                Ссылка организатора
                <input name="organizerUrl" type="url" maxLength={500} />
              </label>
            </div>
            {error && (
              <p role="alert" className="adm-error">
                {error}
              </p>
            )}
            <div className="adm-controls">
              <button
                className="adm-btn"
                type="button"
                disabled={busy}
                onClick={() => setShowForm(false)}
              >
                Отмена
              </button>
              <button className="adm-btn primary" disabled={busy}>
                {busy ? "Сохранение…" : "Опубликовать хакатон"}
              </button>
            </div>
          </form>
        </section>
      )}
      <section className="adm-panel adm-list">
        <div className="adm-toolbar">
          <select
            className="adm-btn"
            aria-label="Статус хакатона"
            value={filter}
            onChange={(e) => {
              setFilter(e.target.value)
              setPage(1)
            }}
          >
            {["all", "Регистрация открыта", "Регистрация закрыта", "Идёт сейчас", "Завершён"].map(
              (s) => (
                <option key={s} value={s}>
                  {s === "all" ? "Все статусы" : s}
                </option>
              ),
            )}
          </select>
          <label className="adm-search">
            <Search size={16} />
            <input
              type="search"
              aria-label="Поиск хакатонов"
              placeholder="Название, место или ID"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />
          </label>
          <button
            className="adm-icon"
            aria-label="Обновить"
            disabled={query.isFetching}
            onClick={() => query.refetch()}
          >
            <RefreshCw size={16} />
          </button>
        </div>
        {notice && (
          <p role="status" className="adm-note">
            {notice}
          </p>
        )}
        {query.isError && (
          <p role="alert" className="adm-error">
            {apiErrorMessage(query.error)}
          </p>
        )}
        {query.isPending ? (
          <p className="adm-empty">Загрузка…</p>
        ) : (
          query.data && (
            <>
              <div className="adm-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Название</th>
                      <th>Начало</th>
                      <th>Окончание</th>
                      <th>Дедлайн</th>
                      <th>Место</th>
                      <th>Статус</th>
                      <th>Обложка</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice((current - 1) * 15, current * 15).map((item) => (
                      <tr key={item.id}>
                        <td>
                          <Link href={`/events/${item.id}`}>{item.name}</Link>
                          <small>#{item.id}</small>
                        </td>
                        <td>{shortDate(item.startDate, true)}</td>
                        <td>{shortDate(item.endDate, true)}</td>
                        <td>{shortDate(item.registrationDeadline, true)}</td>
                        <td>{item.location ?? "—"}</td>
                        <td>
                          <span className="adm-pill">{hackathonStatus(item, now)}</span>
                        </td>
                        <td>
                          <Link href={`/admin/hackathons/${item.id}/cover`}
                            aria-label={`Обложка хакатона ${item.name}`}>
                            {item.coverImageUrl ? "Изменить" : "Добавить"}
                          </Link>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!rows.length && <p className="adm-empty">Хакатоны не найдены.</p>}
              <div className="adm-pager">
                <span>Записей · {rows.length}</span>
                <div>
                  <button
                    className="adm-btn"
                    disabled={current === 1}
                    onClick={() => setPage(current - 1)}
                  >
                    Назад
                  </button>
                  {current} / {pages}
                  <button
                    className="adm-btn"
                    disabled={current === pages}
                    onClick={() => setPage(current + 1)}
                  >
                    Далее
                  </button>
                </div>
              </div>
            </>
          )
        )}
      </section>
      <p className="adm-muted adm-note">Редактирование и удаление хакатонов ожидают API.</p>
    </>
  )
}
