"use client"

import type { PageResponse } from "@/types/api"

export function CatalogPagination({
  data,
  onPageChange,
}: {
  data: Pick<PageResponse<unknown>, "page" | "limit" | "total">
  onPageChange: (page: number) => void
}) {
  const pages = Math.max(1, Math.ceil(data.total / data.limit))
  if (pages <= 1 && data.page <= 1) return null
  return (
    <div className="project-pagination">
      <button
        type="button"
        className="btn secondary small"
        disabled={data.page <= 1}
        onClick={() => onPageChange(data.page - 1)}
      >
        Назад
      </button>
      <span>
        Страница {data.page} из {pages} · {data.total} всего
      </span>
      <button
        type="button"
        className="btn secondary small"
        disabled={data.page >= pages}
        onClick={() => onPageChange(data.page + 1)}
      >
        Далее
      </button>
    </div>
  )
}
