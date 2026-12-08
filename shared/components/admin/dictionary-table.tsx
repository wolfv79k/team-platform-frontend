"use client"

import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { RefreshCw, Search } from "lucide-react"
import { apiErrorMessage } from "@/services/api-error"
import { dictionariesApi } from "@/services/dictionaries.api"

const dictionaries = [
  { key: "skills", title: "Навыки" },
  { key: "locations", title: "Локации" },
  { key: "roles", title: "Роли в проектах и командах" },
] as const

const pageSize = 25

export function DictionaryTable() {
  const [kind, setKind] = useState<(typeof dictionaries)[number]["key"]>("skills")
  const [search, setSearch] = useState("")
  const [page, setPage] = useState(1)
  const query = useQuery({
    queryKey: ["dictionaries", kind],
    queryFn: () => dictionariesApi[kind](),
  })
  const term = search.trim().toLocaleLowerCase("ru")
  const rows = (query.data ?? []).filter(({ id, name }) =>
    name.toLocaleLowerCase("ru").includes(term) || String(id).includes(term),
  )
  const pages = Math.max(1, Math.ceil(rows.length / pageSize))
  const current = Math.min(page, pages)

  return (
    <>
      <div className="adm-heading">
        <div>
          <h1>Справочники</h1>
          <p>Добавление записей станет доступно после обновления API.</p>
        </div>
      </div>
      <section className="adm-panel adm-list">
        <div className="adm-toolbar">
          <div className="adm-tabs">
            {dictionaries.map(({ key, title }) => (
              <button key={key} aria-pressed={kind === key} onClick={() => {
                setKind(key)
                setSearch("")
                setPage(1)
              }}>{title}</button>
            ))}
          </div>
          <label className="adm-search">
            <Search size={16} />
            <input type="search" aria-label="Поиск по справочнику" placeholder="Название или ID"
              value={search} onChange={(event) => {
                setSearch(event.target.value)
                setPage(1)
              }} />
          </label>
          <button className="adm-icon" aria-label="Обновить справочник" disabled={query.isFetching}
            onClick={() => query.refetch()}><RefreshCw size={16} /></button>
        </div>
        {query.isError && <p role="alert" className="adm-error">{apiErrorMessage(query.error)}</p>}
        {query.isPending && <p role="status" className="adm-empty">Загрузка справочника…</p>}
        {query.data && (rows.length ? (
          <>
            <div className="adm-scroll">
              <table>
                <thead><tr><th>Название</th><th>ID</th></tr></thead>
                <tbody>
                  {rows.slice((current - 1) * pageSize, current * pageSize).map(({ id, name }) => (
                    <tr key={id}><td>{name}</td><td>{id}</td></tr>
                  ))}
                </tbody>
              </table>
            </div>
            <div className="adm-pager">
              <span>Записей · {rows.length}</span>
              <div>
                <button className="adm-btn" disabled={current <= 1}
                  onClick={() => setPage(current - 1)}>Назад</button>
                {current} / {pages}
                <button className="adm-btn" disabled={current >= pages}
                  onClick={() => setPage(current + 1)}>Далее</button>
              </div>
            </div>
          </>
        ) : <p className="adm-empty">Записи не найдены.</p>)}
      </section>
    </>
  )
}
