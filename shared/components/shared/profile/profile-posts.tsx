
"use client"

import Link from "next/link"
import { useInfiniteQuery } from "@tanstack/react-query"
import { peopleApi } from "@/services/people.api"
import { apiErrorMessage } from "@/services/api-error"
import { PhotoCover } from "@/shared/components/shared/catalog/catalog-media"
import { httpUrl } from "@/shared/lib/project-display"

const dateFormat = new Intl.DateTimeFormat("ru-RU", { dateStyle: "long", timeZone: "Europe/Moscow" })
const postsKey = ["profile-posts"] as const

export function profilePostsKey(username?: string) {
  return username ? [...postsKey, username] : postsKey
}

export default function ProfilePosts({ username, own = false }: { username: string; own?: boolean }) {
  const posts = useInfiniteQuery({
    queryKey: profilePostsKey(username),
    queryFn: ({ pageParam, signal }) => peopleApi.posts(username, { page: pageParam, limit: 12 }, signal),
    initialPageParam: 1,
    getNextPageParam: ({ page, limit, total }) => page * limit < total ? page + 1 : undefined,
  })
  const items = posts.data?.pages.flatMap(({ items }) => items) ?? []

  return (
    <section className="work-section profile-posts" aria-labelledby="profile-posts-title">
      <h2 id="profile-posts-title" className="text-section font-semibold">Посты</h2>
      {posts.isPending ? (
        <p className="mt-3 text-sm text-account-subtle" role="status">Загружаем публикации…</p>
      ) : posts.isError && !posts.data ? (
        <div className="mt-3">
          <p role="alert">{apiErrorMessage(posts.error)}</p>
          <button type="button" className="mt-2 rounded-lg border px-3 py-2 text-sm" onClick={() => posts.refetch()}>
            Повторить
          </button>
        </div>
      ) : items.length ? (
        <div className="mt-3 grid gap-3">
          {items.map((post) => {
            const communityPath = `/communities/${post.community.id}`
            const path = `${communityPath}/posts/${post.id}`
            const image = httpUrl(post.imageUrl)
            return (
              <article key={post.id} className="min-w-0 overflow-hidden rounded-xl border border-stroke p-4">
                <div className="mb-2 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-account-subtle">
                  <Link href={communityPath} className="hover:underline">{post.community.name}</Link>
                  <time dateTime={post.createdAt}>{dateFormat.format(new Date(post.createdAt))}</time>
                </div>
                {post.title && (
                  <h3 className="text-body-large font-semibold break-words"><Link href={path} className="hover:underline">{post.title}</Link></h3>
                )}
                <p className="mt-1 line-clamp-4 whitespace-pre-wrap break-words text-sm">{post.text}</p>
                {image && (
                  <PhotoCover className="mt-3 aspect-video w-full rounded-lg object-cover"
                    photo={{ src: image, width: 640, height: 360, alt: "" }} />
                )}
                <Link href={path} className="mt-3 inline-block text-sm font-medium text-link-accent hover:underline">
                  Открыть публикацию
                </Link>
              </article>
            )
          })}
          {posts.isFetchNextPageError && <p className="text-sm" role="alert">{apiErrorMessage(posts.error)}</p>}
          {posts.hasNextPage && (
            <button type="button" className="justify-self-start rounded-lg border px-3 py-2 text-sm"
              disabled={posts.isFetchingNextPage} onClick={() => posts.fetchNextPage()}>
              {posts.isFetchingNextPage ? "Загружаем…" : posts.isFetchNextPageError ? "Повторить загрузку" : "Показать ещё"}
            </button>
          )}
        </div>
      ) : (
        <>
          <p className="mt-2 text-sm text-account-subtle">Публикаций пока нет.</p>
          {own && <Link href="/communities" className="mt-3 inline-block text-sm font-medium text-link-accent hover:underline">Открыть сообщества</Link>}
        </>
      )}
    </section>
  )
}
