"use client"

import "@/app/styles/community-content.css"
import "@/app/styles/catalog-details.css"
import "@/app/styles/forms.css"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState, type FormEvent } from "react"
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"
import { MessageSquare, Plus, Trash2 } from "lucide-react"
import { communitiesApi } from "@/services/communities.api"
import { apiErrorMessage } from "@/services/api-error"
import { BrowseLayout } from "@/shared/components/shared/layout/browse-layout"
import { useViewer } from "@/shared/components/shared/layout/viewer-provider"
import { ProfileAvatar } from "@/shared/components/shared/profile/profile-media"
import { loginUrl, httpUrl } from "@/shared/lib/project-display"
import type { CommunityPostView, CommunityView, PublicUser } from "@/types/api"
import { CatalogPagination } from "./catalog-pagination"
import { FormField, FormHeading, FormSection, ProjectFormFooter } from "./project-form-fields"
import { PhotoCover } from "./catalog-media"
import { profilePostsKey } from "../profile/profile-posts"

const format = new Intl.DateTimeFormat("ru-RU", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Europe/Moscow",
})
const postKey = (id: number) => ["communities", "posts", id] as const
const commentKey = (id: number, postId: number) => ["communities", "comments", id, postId] as const
const postPath = (id: number, postId: number) => `/communities/${id}/posts/${postId}`
const communityPath = (id: number) => `/communities/${id}`

function Byline({ author, date }: { author: PublicUser; date: string }) {
  const name = author.name || author.username
  return (
    <div className="content-byline">
      <Link href={`/${encodeURIComponent(author.username)}`}>
        <ProfileAvatar name={name} url={author.avatarUrl} size={32} />
        <strong>{name}</strong>
      </Link>
      <time dateTime={date}>{format.format(new Date(date))}</time>
    </div>
  )
}

function PostCard({
  post,
  community,
  detail = false,
  onRemoved,
}: {
  post: CommunityPostView
  community: CommunityView
  detail?: boolean
  onRemoved?: () => void
}) {
  const viewer = useViewer()
  const client = useQueryClient()
  const router = useRouter()
  const owner = viewer?.id === post.authorId || viewer?.id === community.creatorId
  const admin = viewer?.role === "ADMIN"
  const remove = useMutation({
    mutationFn: () => communitiesApi.removePost(community.id, post.id, !!admin && !owner),
    onSuccess: async () => {
      if (detail) router.replace(communityPath(community.id))
      onRemoved?.()
      await Promise.all([
        client.invalidateQueries({ queryKey: postKey(community.id) }),
        client.invalidateQueries({ queryKey: profilePostsKey(post.author.username) }),
      ])
    },
  })
  const title = post.title || "Публикация"
  const image = httpUrl(post.imageUrl)
  return (
    <article className="community-post-card">
      <div className="content-card-top">
        <Byline author={post.author} date={post.createdAt} />
        {(owner || admin) && (
          <button
            className="btn quiet small"
            type="button"
            disabled={remove.isPending}
            aria-label="Удалить публикацию"
            onClick={() => {
              if (window.confirm("Удалить публикацию и её комментарии?")) remove.mutate()
            }}
          >
            <Trash2 size={15} /> Удалить
          </button>
        )}
      </div>
      {detail ? (
        <h1>{title}</h1>
      ) : (
        <h3>
          <Link href={postPath(community.id, post.id)}>{title}</Link>
        </h3>
      )}
      <p className={`community-post-text${detail ? "" : " post-excerpt"}`}>{post.text}</p>
      {image && (
        <PhotoCover
          className="community-post-photo"
          photo={{ src: image, alt: title, width: 960, height: 540 }}
          decorative={false}
        />
      )}
      {!detail && (
        <Link className="community-post-link" href={postPath(community.id, post.id)}>
          <MessageSquare size={16} /> Читать и комментировать
        </Link>
      )}
      {remove.isError && (
        <p className="field-error" role="alert">
          {apiErrorMessage(remove.error)}
        </p>
      )}
    </article>
  )
}

export function CommunityPosts({ community }: { community: CommunityView }) {
  const viewer = useViewer()
  const [page, setPage] = useState(1)
  const query = useQuery({
    queryKey: [...postKey(community.id), "list", page],
    queryFn: ({ signal }) => communitiesApi.posts(community.id, { page, limit: 10 }, signal),
  })
  const createPath = `${communityPath(community.id)}/posts/new`
  return (
    <section className="entity-section">
      <div className="content-section-heading">
        <h2>Публикации {query.data ? <small>· {query.data.total}</small> : null}</h2>
        <Link className="btn primary small" href={viewer ? createPath : loginUrl(createPath)}>
          <Plus size={15} /> Написать пост
        </Link>
      </div>
      {query.isPending ? (
        <p className="reading" role="status">
          Загружаем публикации…
        </p>
      ) : query.isError ? (
        <div className="empty-tab">
          <p>{apiErrorMessage(query.error)}</p>
          <button className="btn secondary small" onClick={() => query.refetch()}>
            Повторить
          </button>
        </div>
      ) : (
        <>
          {query.data.items.length ? (
            <div className="community-post-list">
              {query.data.items.map((post) => (
                <PostCard
                  post={post}
                  community={community}
                  key={post.id}
                  onRemoved={() => {
                    if (query.data.items.length === 1 && page > 1) setPage(page - 1)
                  }}
                />
              ))}
            </div>
          ) : (
            <p className="reading">Публикаций пока нет.</p>
          )}
          <CatalogPagination data={query.data} onPageChange={setPage} />
        </>
      )}
    </section>
  )
}

async function findPost(id: number, postId: number, signal: AbortSignal) {
  let page = 1
  for (;;) {
    const response = await communitiesApi.posts(id, { page, limit: 50 }, signal)
    const post = response.items.find((item) => item.id === postId)
    if (post) return post
    if (!response.items.length || page * response.limit >= response.total) return null
    page += 1
  }
}

function PostComments({ community, postId }: { community: CommunityView; postId: number }) {
  const viewer = useViewer()
  const client = useQueryClient()
  const [page, setPage] = useState(1)
  const [text, setText] = useState("")
  const [error, setError] = useState("")
  const key = commentKey(community.id, postId)
  const query = useQuery({
    queryKey: [...key, page],
    queryFn: ({ signal }) =>
      communitiesApi.comments(community.id, postId, { page, limit: 20 }, signal),
  })
  const create = useMutation({
    mutationFn: () => communitiesApi.createComment(community.id, postId, text.trim()),
    onSuccess: async () => {
      setText("")
      setError("")
      await client.invalidateQueries({ queryKey: key })
      const latest = await communitiesApi
        .comments(community.id, postId, { page: 1, limit: 20 })
        .catch(() => null)
      if (latest) setPage(Math.max(1, Math.ceil(latest.total / latest.limit)))
    },
  })
  const remove = useMutation({
    mutationFn: ({ commentId, admin }: { commentId: number; admin: boolean }) =>
      communitiesApi.removeComment(community.id, postId, commentId, admin),
    onSuccess: async () => {
      if (query.data?.items.length === 1 && page > 1) setPage(page - 1)
      await client.invalidateQueries({ queryKey: key })
    },
  })
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!text.trim()) {
      setError("Введите комментарий.")
      return
    }
    setError("")
    create.mutate()
  }
  return (
    <section className="entity-section community-comments">
      <div className="content-section-heading">
        <h2>Комментарии {query.data ? <small>· {query.data.total}</small> : null}</h2>
      </div>
      {query.isPending ? (
        <p className="reading">Загружаем комментарии…</p>
      ) : query.isError ? (
        <div className="empty-tab">
          <p>{apiErrorMessage(query.error)}</p>
          <button className="btn secondary small" onClick={() => query.refetch()}>
            Повторить
          </button>
        </div>
      ) : (
        <>
          {query.data.items.length ? (
            <div className="comment-list">
              {query.data.items.map((comment) => {
                const owner = viewer?.id === comment.authorId || viewer?.id === community.creatorId
                const admin = viewer?.role === "ADMIN"
                return (
                  <article className="comment-row" key={comment.id}>
                    <div className="content-card-top">
                      <Byline author={comment.author} date={comment.createdAt} />
                      {(owner || admin) && (
                        <button
                          className="btn quiet small"
                          type="button"
                          aria-label="Удалить комментарий"
                          disabled={remove.isPending}
                          onClick={() => {
                            if (window.confirm("Удалить комментарий?"))
                              remove.mutate({ commentId: comment.id, admin: !!admin && !owner })
                          }}
                        >
                          <Trash2 size={15} />
                        </button>
                      )}
                    </div>
                    <p className="community-post-text">{comment.text}</p>
                  </article>
                )
              })}
            </div>
          ) : (
            <p className="reading">Комментариев пока нет.</p>
          )}
          <CatalogPagination data={query.data} onPageChange={setPage} />
        </>
      )}
      {remove.isError && (
        <p role="alert" className="field-error">
          {apiErrorMessage(remove.error)}
        </p>
      )}
      {viewer ? (
        <form className="project-inline-form" onSubmit={submit}>
          <div className="field">
            <label htmlFor="comment-text">Твой комментарий</label>
            <textarea
              id="comment-text"
              rows={3}
              required
              value={text}
              onChange={(e) => {
                setText(e.target.value)
                setError("")
              }}
              disabled={create.isPending}
            />
          </div>
          <div className="project-action-row">
            <button
              className="btn primary"
              type="submit"
              disabled={create.isPending || !text.trim()}
            >
              {create.isPending ? "Отправляем…" : "Отправить"}
            </button>
            <small>Комментировать могут участники сообщества.</small>
          </div>
          {(error || create.isError) && (
            <p role="alert" className="field-error">
              {error || apiErrorMessage(create.error)}
            </p>
          )}
        </form>
      ) : (
        <Link className="btn secondary" href={loginUrl(postPath(community.id, postId))}>
          Войти, чтобы комментировать
        </Link>
      )}
    </section>
  )
}

export function CommunityPostPage({ id, postId }: { id: number; postId: number }) {
  const community = useQuery({
    queryKey: ["communities", "detail", id],
    queryFn: () => communitiesApi.get(id),
  })
  const post = useQuery({
    queryKey: [...postKey(id), "detail", postId],
    queryFn: ({ signal }) => findPost(id, postId, signal),
  })
  return (
    <BrowseLayout title={community.data?.name || "Публикация"} back={communityPath(id)}>
      <div className="entity-detail">
        {community.isPending || post.isPending ? (
          <p className="reading" role="status">
            Загружаем публикацию…
          </p>
        ) : community.isError || post.isError ? (
          <div className="empty-tab">
            <h2>Не удалось открыть публикацию</h2>
            <p>{apiErrorMessage(community.error || post.error)}</p>
            <button
              className="btn secondary"
              onClick={() => {
                void community.refetch()
                void post.refetch()
              }}
            >
              Повторить
            </button>
          </div>
        ) : !post.data ? (
          <div className="empty-tab">
            <h2>Публикация не найдена</h2>
            <Link className="btn secondary" href={communityPath(id)}>
              К сообществу
            </Link>
          </div>
        ) : (
          <>
            <PostCard post={post.data} community={community.data} detail />
            <PostComments community={community.data} postId={postId} />
          </>
        )}
      </div>
    </BrowseLayout>
  )
}

export function CommunityPostForm({ id }: { id: number }) {
  const viewer = useViewer()
  const router = useRouter()
  const client = useQueryClient()
  const [validation, setValidation] = useState("")
  const back = communityPath(id)
  const query = useQuery({
    queryKey: ["communities", "detail", id],
    queryFn: () => communitiesApi.get(id),
  })
  const mutation = useMutation({
    mutationFn: (fields: { title?: string; text: string }) => communitiesApi.createPost(id, fields),
    onSuccess: async (post) => {
      client.setQueryData([...postKey(id), "detail", post.id], post)
      await Promise.all([
        client.invalidateQueries({ queryKey: postKey(id) }),
        client.invalidateQueries({ queryKey: profilePostsKey(viewer?.username) }),
      ])
      router.replace(postPath(id, post.id))
    },
  })
  function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const data = new FormData(event.currentTarget)
    const title = String(data.get("title") ?? "").trim()
    const text = String(data.get("text") ?? "").trim()
    if (!text || [...title].length > 255) {
      setValidation("Заполните текст и проверьте заголовок.")
      return
    }
    setValidation("")
    mutation.mutate({ title: title || undefined, text })
  }
  return (
    <BrowseLayout title="Новая публикация" back={back}>
      {!viewer ? (
        <div className="empty-tab">
          <p>Войдите, чтобы опубликовать пост.</p>
          <Link className="btn primary" href={loginUrl(`${back}/posts/new`)}>
            Войти
          </Link>
        </div>
      ) : query.isPending ? (
        <div className="empty-tab">Загружаем сообщество…</div>
      ) : query.isError ? (
        <div className="empty-tab">
          <p>{apiErrorMessage(query.error)}</p>
          <button className="btn secondary" onClick={() => query.refetch()}>
            Повторить
          </button>
        </div>
      ) : (
        <form className="project-form" onSubmit={submit}>
          <FormHeading
            icon={MessageSquare}
            title="Новая публикация"
            description={query.data.name}
          />
          <fieldset disabled={mutation.isPending} className="min-w-0">
            <FormSection
              title="Публикация"
              description="Публиковать посты могут участники сообщества."
            >
              <FormField name="title" label="Заголовок" max={255} placeholder="О чём этот пост?" />
              <FormField
                name="text"
                label="Текст"
                required
                rows={8}
                placeholder="Поделись своими мыслями"
              />
            </FormSection>
          </fieldset>
          <ProjectFormFooter
            back={back}
            submitLabel="Опубликовать"
            pending={mutation.isPending}
            error={validation || (mutation.isError ? apiErrorMessage(mutation.error) : "")}
          />
        </form>
      )}
    </BrowseLayout>
  )
}
