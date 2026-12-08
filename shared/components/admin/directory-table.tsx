"use client"

import Link from "next/link"
import { useState } from "react"
import { useQuery } from "@tanstack/react-query"
import { RefreshCw, Search } from "lucide-react"
import { apiErrorMessage } from "@/services/api-error"
import { teamsApi } from "@/services/teams.api"
import { peopleApi } from "@/services/people.api"
import { shortDate } from "@/shared/lib/admin-catalog"
import { publicProfilePath } from "@/shared/lib/profile-routes"

const limit = 15

export function DirectoryTable({ kind }: { kind: "teams" | "people" }) {
  const teams = kind === "teams"
  const [search, setSearch] = useState("")
  const [term, setTerm] = useState("")
  const [page, setPage] = useState(1)
  const [recruitment, setRecruitment] = useState("")
  const filters = {
    page,
    limit,
    search: term || undefined,
    recruitmentOpen: recruitment ? recruitment === "open" : undefined,
  }
  const query = useQuery({
    queryKey: ["admin-directory", kind, filters],
    queryFn: async ({ signal }) => {
      if (teams) {
        const data = await teamsApi.list(filters, signal)
        return {
          ...data,
          items: data.items.map((team) => ({
            id: team.id,
            name: team.name,
            href: `/teams/${team.id}`,
            label: `#${team.id}`,
            details: [
              `@${team.captain.username}`,
              team._count.teamMembers,
              team.recruitmentOpen ? "Открыт" : "Закрыт",
              shortDate(team.createdAt, true),
            ],
          })),
        }
      }
      const data = await peopleApi.list({ page, limit, search: filters.search }, signal)
      return {
        ...data,
        items: data.items.map((person) => ({
          id: person.id,
          name: person.name || person.username,
          href: publicProfilePath(person.username),
          label: `@${person.username}`,
          details: [
            person.location?.name ?? "—",
            person.userSkills.map(({ skill }) => skill.name).join(", ") || "—",
          ],
        })),
      }
    },
  })
  const pages = Math.max(1, Math.ceil((query.data?.total ?? 0) / limit))

  return (
    <>
      <div className="adm-heading"><h1>{teams ? "Команды" : "Профили"}</h1></div>
      <section className="adm-panel adm-list">
        <form className="adm-toolbar" onSubmit={(event) => {
          event.preventDefault()
          setTerm(search.trim())
          setPage(1)
        }}>
          <label className="adm-search">
            <Search size={16} />
            <input type="search" aria-label={teams ? "Поиск команд" : "Поиск профилей"}
              placeholder={teams ? "Название или описание" : "Имя или @username"}
              maxLength={100} value={search} onChange={(event) => setSearch(event.target.value)} />
          </label>
          <button type="submit" className="adm-btn">Найти</button>
          {teams && <select className="adm-btn" aria-label="Статус набора" value={recruitment}
            onChange={(event) => {
              setRecruitment(event.target.value)
              setPage(1)
            }}>
            <option value="">Любой статус набора</option>
            <option value="open">Набор открыт</option>
            <option value="closed">Набор закрыт</option>
          </select>}
          <button type="button" className="adm-icon" aria-label="Обновить список"
            disabled={query.isFetching} onClick={() => query.refetch()}><RefreshCw size={16} /></button>
        </form>
        {query.isError && <p role="alert" className="adm-error">{apiErrorMessage(query.error)}</p>}
        {query.isPending && <p role="status" className="adm-empty">Загрузка…</p>}
        {query.data && (
          <>
            <div className="adm-scroll">
              <table>
                <thead>
                  <tr>
                    {(teams ? ["Название", "Капитан", "Участники", "Набор", "Создано"]
                      : ["Имя", "Локация", "Навыки"]).map((label) => <th key={label}>{label}</th>)}
                  </tr>
                </thead>
                <tbody>
                  {query.data.items.map((item) => (
                    <tr key={item.id}>
                      <td>
                        {item.href ? <Link href={item.href}>{item.name}</Link> : item.name}
                        <small>{item.label}</small>
                      </td>
                      {item.details.map((detail, index) => <td key={index}>{detail}</td>)}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            {!query.data.items.length && <p className="adm-empty">Записи не найдены.</p>}
            <div className="adm-pager">
              <span>Записей · {query.data.total}</span>
              <div>
                <button className="adm-btn" disabled={page <= 1} onClick={() => setPage(page - 1)}>Назад</button>
                {page} / {pages}
                <button className="adm-btn" disabled={page >= pages} onClick={() => setPage(page + 1)}>Далее</button>
              </div>
            </div>
          </>
        )}
      </section>
    </>
  )
}
