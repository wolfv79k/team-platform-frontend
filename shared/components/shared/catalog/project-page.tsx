"use client"

import "@/app/styles/catalog.css"
import "@/app/styles/catalog-details.css"
import "@/app/styles/forms.css"
import Link from "next/link"
import { useRouter } from "next/navigation"
import { useState } from "react"
import { useQueryClient } from "@tanstack/react-query"
import { ArrowUpRight, FolderKanban, Pencil, Trash2 } from "lucide-react"
import { projectsApi } from "@/services/projects.api"
import { apiErrorMessage } from "@/services/api-error"
import { projectKeys, useProject, useProjectMutation } from "@/shared/lib/project-queries"
import { httpUrl, statusLabels, statusTone } from "@/shared/lib/project-display"
import { useViewer } from "@/shared/components/shared/layout/viewer-provider"
import { BrowseLayout } from "@/shared/components/shared/layout/browse-layout"
import { Icon } from "@/shared/components/ui/icon"
import { PhotoCover } from "./catalog-media"
import { CoverManager } from "./cover-manager"
import { Tag } from "./catalog-tags"
import { DetailAuthor } from "./detail-author"
import { ProjectApplicationPanel } from "./project-applications"
import {
  MyContribution,
  ProjectMembers,
  ProjectOpenRoles,
  ProjectSkills,
} from "./project-management"
import { ProjectStatus } from "@/types/enums"

const projectDate = new Intl.DateTimeFormat("ru-RU", {
  dateStyle: "long",
  timeZone: "Europe/Moscow",
})

export default function ProjectPage({ id, initialTab = "about" }: { id: number; initialTab?: string }) {
  const viewer = useViewer()
  const query = useProject(id)
  const queryClient = useQueryClient()
  const router = useRouter()
  const [requestedTab, setTab] = useState(initialTab)
  const remove = useProjectMutation(() => projectsApi.remove(id))
  const changeStatus = useProjectMutation(async (status: ProjectStatus) => {
    const updated = await projectsApi.updateStatus(id, status)
    queryClient.setQueryData(projectKeys.detail(id), updated)
    return updated
  })
  const placement = useProjectMutation(async (portfolioOnly: boolean) => {
    const updated = await projectsApi.setPortfolio(id, portfolioOnly)
    queryClient.setQueryData(projectKeys.detail(id), (current: typeof query.data) =>
      current ? { ...current, portfolioOnly: updated.portfolioOnly } : current,
    )
    setTab("about")
    router.refresh()
  })
  if (query.isPending)
    return (
      <BrowseLayout title="Проекты" back="/projects">
        <div className="empty-tab">
          <p>Загружаем проект…</p>
        </div>
      </BrowseLayout>
    )
  if (!query.data || query.isError)
    return (
      <BrowseLayout title="Проекты" back="/projects">
        <div className="empty-tab">
          <h2>Не удалось открыть проект</h2>
          <p>{apiErrorMessage(query.error)}</p>
          <button className="btn secondary" onClick={() => query.refetch()}>
            Повторить
          </button>
          <Link className="btn quiet" href="/projects">
            Вернуться к проектам
          </Link>
        </div>
      </BrowseLayout>
    )
  const project = query.data
  const personal = project.portfolioOnly === true
  const tab = personal ? "about" : requestedTab
  const back = personal ? "/user" : "/projects"
  const isOwner = viewer?.id === project.authorId
  const canEditCover = isOwner || viewer?.role === "ADMIN"
  const refreshCovers = () => queryClient.invalidateQueries({ queryKey: ["projects"] })
  const member = project.projectMembers.find((item) => item.userId === viewer?.id)
  const photos = project.coverImageUrls.map(httpUrl).filter((url): url is string => !!url)
  const logo = httpUrl(project.logoUrl)
  const projectUrl = httpUrl(project.projectUrl)
  const videoUrl = httpUrl(project.videoUrl)
  const onApply =
    !personal && !member && !isOwner && project.status === ProjectStatus.RECRUITMENT
      ? () => setTab("applications")
      : undefined
  return (
    <BrowseLayout title={project.name} back={back}>
      <article className="project-detail detail-page">
        <header className="detail-hero">
          {photos[0] && (
            <figure className="cover-frame">
              <PhotoCover
                photo={{ src: photos[0], width: 1200, height: 675, alt: project.name }}
                decorative={false}
              />
            </figure>
          )}
          <div className="detail-hero-content">
            <div className="detail-title">
              <div className="project-identity">
                {logo ? (
                  <PhotoCover
                    className="project-logo"
                    photo={{ src: logo, width: 72, height: 72, alt: project.name }}
                  />
                ) : (
                  <span className="entity-mark" aria-hidden="true">
                    <FolderKanban size={25} />
                  </span>
                )}
                <div>
                  <h1>{project.name}</h1>
                  {project.slogan && <p>{project.slogan}</p>}
                  {personal && <Tag tone="blue">Личная работа</Tag>}
                </div>
              </div>
              {isOwner ? (
                <div className="project-detail-status">
                  <label htmlFor="project-detail-status">{personal ? "Статус работы" : "Статус проекта"}</label>
                  <select
                    id="project-detail-status"
                    value={
                      changeStatus.isPending
                        ? (changeStatus.variables ?? project.status)
                        : project.status
                    }
                    disabled={changeStatus.isPending}
                    onChange={(event) => changeStatus.mutate(event.target.value as ProjectStatus)}
                  >
                    {Object.values(ProjectStatus).map((status) => (
                      <option key={status} value={status}>
                        {statusLabels[status]}
                      </option>
                    ))}
                  </select>
                  {changeStatus.isPending && <small role="status">Сохраняем…</small>}
                  {changeStatus.isError && (
                    <small className="field-error" role="alert">
                      {apiErrorMessage(changeStatus.error)}
                    </small>
                  )}
                  {changeStatus.isSuccess && <small role="status">Статус сохранён</small>}
                </div>
              ) : (
                <Tag tone={statusTone[project.status]}>{statusLabels[project.status]}</Tag>
              )}
            </div>
            <div className="project-action-row detail-actions">
              {projectUrl && (
                <a
                  className="btn secondary small"
                  href={projectUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Открыть проект <Icon icon={ArrowUpRight} />
                </a>
              )}
              {videoUrl && (
                <a
                  className="btn secondary small"
                  href={videoUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Смотреть видео <Icon icon={ArrowUpRight} />
                </a>
              )}
              {isOwner && (
                <>
                  <Link className="btn primary small" href={`/projects/${id}/edit`}>
                    <Icon icon={Pencil} />
                    Редактировать
                  </Link>
                  <button type="button" className="btn secondary small" disabled={placement.isPending}
                    onClick={() => {
                      if (personal && !window.confirm("Показать эту работу в общем каталоге проектов?")) return
                      placement.mutate(!personal)
                    }}>
                    {personal ? "Опубликовать в каталоге" : "Перенести в портфолио"}
                  </button>
                  <button
                    className="btn quiet small"
                    disabled={remove.isPending}
                    onClick={async () => {
                      if (!window.confirm(`Удалить проект «${project.name}»? Это действие необратимо.`))
                        return
                      try {
                        await remove.mutateAsync()
                        router.push(back)
                        router.refresh()
                      } catch {
                        /* shown below */
                      }
                    }}
                  >
                    <Icon icon={Trash2} />
                    Удалить
                  </button>
                </>
              )}
              {tab === "about" && onApply && project.projectOpenRoles.some((role) => role.slots > 0) && (
                <button className="btn primary small" onClick={onApply}>
                  Подать заявку
                </button>
              )}
            </div>
            {placement.isError && <p className="field-error" role="alert">{apiErrorMessage(placement.error)}</p>}
            {remove.isError && (
              <p className="field-error" role="alert">
                {apiErrorMessage(remove.error)}
              </p>
            )}
          </div>
        </header>
        {!personal && <nav className="detail-tabs" aria-label="Разделы проекта">
          {[
            ["about", "О проекте"],
            ["members", `Команда (${project.projectMembers.length})`],
            ["applications", "Заявки и приглашения"],
          ].map(([value, label]) => (
            <button
              key={value}
              type="button"
              className={tab === value ? "active" : ""}
              aria-pressed={tab === value}
              onClick={() => setTab(value)}
            >
              {label}
            </button>
          ))}
        </nav>}
        {tab === "about" ? (
          <div className="detail-columns">
            <div className="detail-content">
              <section className="entity-section">
                <h2>О проекте</h2>
                <p className="reading whitespace-pre-wrap">
                  {project.description || "Автор ещё не добавил описание."}
                </p>
              </section>
              {project.idea && (
                <div className="idea-origin">
                  <strong>
                    Проект вырос из идеи{" "}
                    <Link className="project-inline-link" href={`/ideas/${project.idea.id}`}>«{project.idea.name}»</Link>
                  </strong>
                  {project.idea.description && (
                    <p className="reading whitespace-pre-wrap">{project.idea.description}</p>
                  )}
                </div>
              )}
              {canEditCover && (
                <CoverManager title="Обложка проекта" images={photos}
                  onUpload={async (file) => { await projectsApi.uploadCover(id, file); await refreshCovers() }}
                  onRemove={async (url) => { await projectsApi.removeCover(id, url); await refreshCovers() }}
                  onMakePrimary={async (url) => { await projectsApi.makeCoverPrimary(id, url); await refreshCovers() }} />
              )}
              {member && <MyContribution projectId={id} member={member} />}
              <ProjectSkills project={project} isOwner={isOwner} />
              {project.partners.length > 0 && (
                <section className="entity-section">
                  <h2>Партнёры</h2>
                  <div className="mini-skills">
                    {project.partners.map((partner, index) => (
                      <Tag key={`${partner}-${index}`}>{partner}</Tag>
                    ))}
                  </div>
                </section>
              )}
              {photos.length > 1 && (
                <section className="entity-section">
                  <h2>Галерея</h2>
                  <div className="project-gallery">
                    {photos.slice(1).map((photo, index) => (
                      <a
                        key={`${photo}-${index}`}
                        href={photo}
                        target="_blank"
                        rel="noopener noreferrer"
                      >
                        <PhotoCover
                          photo={{
                            src: photo,
                            width: 640,
                            height: 360,
                            alt: `Изображение проекта ${index + 2}`,
                          }}
                          decorative={false}
                        />
                      </a>
                    ))}
                  </div>
                </section>
              )}
            </div>
            <aside className="detail-sidebar" aria-label="Сведения о проекте">
              <DetailAuthor
                user={project.author}
                label="Автор проекта"
                byline={
                  <>
                    Создан <time dateTime={project.createdAt}>{projectDate.format(new Date(project.createdAt))}</time>
                  </>
                }
              />
              {!personal && <ProjectOpenRoles project={project} isOwner={isOwner} />}
            </aside>
          </div>
        ) : tab === "members" ? (
          <div className="detail-content">
            <ProjectMembers project={project} viewerId={viewer?.id} isOwner={isOwner} />
            <ProjectOpenRoles project={project} isOwner={isOwner} onApply={onApply} />
            {member && <MyContribution projectId={id} member={member} />}
          </div>
        ) : (
          <ProjectApplicationPanel project={project} isOwner={isOwner} isMember={!!member} />
        )}
      </article>
    </BrowseLayout>
  )
}
