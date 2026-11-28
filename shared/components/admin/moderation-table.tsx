"use client"
import Link from "next/link"
import { useState } from "react"
import { useQuery, useMutation, useQueryClient } from "@tanstack/react-query"
import { MessageSquare, Trash2, RefreshCw } from "lucide-react"
import { useAdminCatalog } from "@/services/admin-catalog.api"
import { communitiesApi } from "@/services/communities.api"
import { allCollectionPages } from "@/shared/lib/collection-queries"
import { apiErrorMessage } from "@/services/api-error"
import { removeAdminContent } from "@/app/admin/actions"
import { shortDate } from "@/shared/lib/admin-catalog"

export function ModerationTable() {
  const communities = useAdminCatalog("communities")
  const [selected, setSelected] = useState<number | null>(null)
  const id = communities.data?.find((row) => row.id === selected)?.id ?? communities.data?.[0]?.id
  return (
    <>
      <div className="adm-heading">
        <div>
          <h1>Модерация публикаций</h1>
          <p>Посты и комментарии во всех сообществах</p>
        </div>
      </div>
      <div className="adm-panel adm-toolbar">
        <label>
          Сообщество{" "}
          <select
            className="adm-btn"
            aria-label="Сообщество"
            value={id ?? ""}
            onChange={(e) => setSelected(Number(e.target.value))}
          >
            <option value="" disabled>
              Выберите сообщество
            </option>
            {communities.data?.map((c) => (
              <option key={c.id} value={c.id}>
                {c.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      {communities.isError && (
        <p role="alert" className="adm-error">
          {apiErrorMessage(communities.error)}
        </p>
      )}
      {id !== undefined ? (
        <CommunityContent key={id} id={id} />
      ) : (
        <p className="adm-empty">
          {communities.isPending ? "Загрузка…" : "Нет сообществ для модерации."}
        </p>
      )}
    </>
  )
}

function CommunityContent({ id }: { id: number }) {
  const client = useQueryClient()
  const [postId, setPostId] = useState<number | null>(null)
  const [search, setSearch] = useState("")
  const [notice, setNotice] = useState("")
  const [page, setPage] = useState(1)
  const postKey = ["admin-posts", id] as const
  const posts = useQuery({
    queryKey: postKey,
    queryFn: ({ signal }) => allCollectionPages((params) => communitiesApi.posts(id, params, signal)),
  })
  const comments = useQuery({
    queryKey: ["admin-comments", id, postId],
    enabled: postId !== null,
    queryFn: ({ signal }) =>
      allCollectionPages((params) => communitiesApi.comments(id, postId!, params, signal)),
  })
  const deletion = useMutation({
    mutationFn: async (target: { post: number; comment?: number }) => {
      const result = await removeAdminContent(id, target.post, target.comment)
      if (result.error) throw new Error(result.error)
      return target
    },
    onSuccess: async (target) => {
      if (target.comment === undefined) setPostId(current => current === target.post ? null : current)
      await Promise.all([
        client.invalidateQueries({ queryKey: postKey }),
        client.invalidateQueries({ queryKey: ["admin-comments", id, target.post] }),
      ])
      setNotice(target.comment === undefined ? "Пост удалён." : "Комментарий удалён.")
    },
  })
  function remove(post: number, comment?: number) {
    if (
      !window.confirm(
        comment === undefined ? "Удалить пост и все его комментарии?" : "Удалить комментарий?",
      )
    )
      return
    setNotice("")
    deletion.mutate({ post, comment })
  }
  const rows = (posts.data?.items ?? []).filter((p) =>
    [p.title ?? "", p.text, p.author.username].some((s) =>
      s.toLowerCase().includes(search.trim().toLowerCase()),
    ),
  )
  const pages = Math.max(1, Math.ceil(rows.length / 15))
  const current = Math.min(page, pages)
  return (
    <>
      <section className="adm-panel adm-recent">
        <div className="adm-toolbar">
          <h2>Публикации</h2>
          <label className="adm-search">
            <input
              type="search"
              aria-label="Поиск публикаций"
              placeholder="Текст или автор"
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />
          </label>
          <button
            className="adm-icon"
            aria-label="Обновить публикации"
            disabled={posts.isFetching}
            onClick={() => posts.refetch()}
          >
            <RefreshCw size={16} />
          </button>
        </div>
        {deletion.isError && (
          <p role="alert" className="adm-error">
            {apiErrorMessage(deletion.error)}
          </p>
        )}
        {notice && (
          <p role="status" className="adm-note">
            {notice}
          </p>
        )}
        {posts.isError && (
          <p role="alert" className="adm-error">
            {apiErrorMessage(posts.error)}
          </p>
        )}
        {posts.isPending ? (
          <p className="adm-empty">Загрузка…</p>
        ) : (
          posts.data && (
            <>
              <div className="adm-scroll">
                <table>
                  <thead>
                    <tr>
                      <th>Публикация</th>
                      <th>Автор</th>
                      <th>Дата</th>
                      <th>Действия</th>
                    </tr>
                  </thead>
                  <tbody>
                    {rows.slice((current - 1) * 15, current * 15).map((p) => (
                      <tr key={p.id}>
                        <td>
                          <Link href={`/communities/${id}/posts/${p.id}`}>
                            {p.title || "Пост " + p.id}
                          </Link>
                          <small className="adm-post-text">{p.text}</small>
                        </td>
                        <td>@{p.author.username}</td>
                        <td>{shortDate(p.createdAt, true)}</td>
                        <td>
                          <div className="adm-controls">
                            <button
                              className="adm-btn"
                              aria-pressed={postId === p.id}
                              onClick={() => setPostId(p.id)}
                            >
                              <MessageSquare size={15} />
                              Комментарии
                            </button>
                            <button
                              className="adm-icon"
                              disabled={deletion.isPending}
                              aria-label={`Удалить пост ${p.title || p.id}`}
                              onClick={() => remove(p.id)}
                            >
                              <Trash2 size={15} />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
              {!rows.length && <p className="adm-empty">Публикаций не найдено.</p>}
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
      {postId !== null && (
        <section className="adm-panel adm-recent">
          <div className="adm-flex">
            <h2>Комментарии к посту #{postId}</h2>
            <button className="adm-btn" onClick={() => setPostId(null)}>
              Закрыть
            </button>
          </div>
          {comments.isError && (
            <p role="alert" className="adm-error">
              {apiErrorMessage(comments.error)}
            </p>
          )}
          {comments.isPending ? (
            <p className="adm-empty">Загрузка…</p>
          ) : (
            comments.data && (
              <>
                <div className="adm-scroll">
                  <table>
                    <thead>
                      <tr>
                        <th>Комментарий</th>
                        <th>Автор</th>
                        <th>Дата</th>
                        <th>Действия</th>
                      </tr>
                    </thead>
                    <tbody>
                      {comments.data.items.map((c) => (
                        <tr key={c.id}>
                          <td className="adm-comment-text">{c.text}</td>
                          <td>@{c.author.username}</td>
                          <td>{shortDate(c.createdAt, true)}</td>
                          <td>
                            <button
                              className="adm-icon"
                              disabled={deletion.isPending}
                              aria-label={`Удалить комментарий ${c.id}`}
                              onClick={() => remove(postId, c.id)}
                            >
                              <Trash2 size={15} />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
                {!comments.data.items.length && <p className="adm-empty">Комментариев пока нет.</p>}
              </>
            )
          )}
        </section>
      )}
    </>
  )
}
