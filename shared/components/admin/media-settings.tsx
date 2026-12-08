"use client"

import Link from "next/link"
import { useQuery, useQueryClient } from "@tanstack/react-query"
import { apiErrorMessage } from "@/services/api-error"
import { hackathonsApi } from "@/services/hackathons.api"
import { projectsApi } from "@/services/projects.api"
import { hackathonKey } from "@/shared/lib/admin-hackathons"
import { projectKeys } from "@/shared/lib/project-queries"
import { CoverManager } from "@/shared/components/shared/catalog/cover-manager"

export function ProjectMediaSettings({ id }: { id: number }) {
  const client = useQueryClient()
  const query = useQuery({ queryKey: projectKeys.detail(id), queryFn: () => projectsApi.get(id) })
  const project = query.data
  const refresh = () => client.invalidateQueries({ queryKey: projectKeys.all })

  return (
    <>
      <div className="adm-heading">
        <div><h1>Изображения проекта</h1>{project && <p>{project.name}</p>}</div>
        <Link className="adm-btn" href="/admin/projects">К списку проектов</Link>
      </div>
      {query.isPending && <p role="status" className="adm-empty">Загрузка проекта…</p>}
      {query.isError && <p role="alert" className="adm-error">{apiErrorMessage(query.error)}</p>}
      {project && (
        <div className="adm-panel adm-media">
          <CoverManager title="Логотип" logo images={project.logoUrl ? [project.logoUrl] : []}
            onUpload={async (file) => { await projectsApi.uploadLogo(id, file); await refresh() }} />
          <CoverManager title="Обложки" images={project.coverImageUrls ?? []}
            onUpload={async (file) => { await projectsApi.uploadCover(id, file); await refresh() }}
            onRemove={async (url) => { await projectsApi.removeCover(id, url); await refresh() }}
            onMakePrimary={async (url) => { await projectsApi.makeCoverPrimary(id, url); await refresh() }} />
        </div>
      )}
    </>
  )
}

export function HackathonCoverSettings({ id }: { id: number }) {
  const client = useQueryClient()
  const query = useQuery({
    queryKey: ["hackathons", "detail", id],
    queryFn: ({ signal }) => hackathonsApi.get(id, signal),
  })
  const hackathon = query.data

  async function saveCover(file?: File) {
    const update = file ? await hackathonsApi.uploadCover(id, file) : await hackathonsApi.removeCover(id)
    client.setQueryData<typeof hackathon>(["hackathons", "detail", id], (item) =>
      item && { ...item, coverImageUrl: update.coverImageUrl },
    )
    await Promise.all([
      client.invalidateQueries({ queryKey: hackathonKey }),
      client.invalidateQueries({ queryKey: ["hackathons"] }),
    ])
  }

  return (
    <>
      <div className="adm-heading">
        <div><h1>Обложка хакатона</h1>{hackathon && <p>{hackathon.name}</p>}</div>
        <Link className="adm-btn" href="/admin/hackathons">К списку хакатонов</Link>
      </div>
      {query.isPending && <p role="status" className="adm-empty">Загрузка хакатона…</p>}
      {query.isError && <p role="alert" className="adm-error">{apiErrorMessage(query.error)}</p>}
      {hackathon && (
        <div className="adm-panel adm-media">
          <CoverManager title="Изображение" images={hackathon.coverImageUrl ? [hackathon.coverImageUrl] : []}
            onUpload={saveCover} onRemove={() => saveCover()} />
        </div>
      )}
    </>
  )
}
