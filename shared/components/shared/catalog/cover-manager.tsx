
"use client"

import { useEffect, useId, useRef, useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { apiErrorMessage } from "@/services/api-error"
import { PhotoCover } from "./catalog-media"

const FORMATS = ["image/jpeg", "image/png", "image/webp"]
const MAX_BYTES = 4 * 1024 * 1024

type CoverAction = { type: "upload"; file: File } | { type: "remove" | "primary"; url: string }

export function CoverManager({ title, images, onUpload, onRemove, onMakePrimary, logo = false }: {
  title: string
  images: string[]
  onUpload: (file: File) => Promise<unknown>
  onRemove?: (url: string) => Promise<unknown>
  onMakePrimary?: (url: string) => Promise<unknown>
  logo?: boolean
}) {
  const fieldId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const [file, setFile] = useState<File>()
  const [previewUrl, setPreviewUrl] = useState("")
  const [error, setError] = useState("")
  const [status, setStatus] = useState("")
  const gallery = !!onMakePrimary
  const full = gallery && images.length >= 5

  useEffect(() => {
    if (previewUrl) return () => URL.revokeObjectURL(previewUrl)
  }, [previewUrl])

  const mutation = useMutation({
    mutationFn: async (action: CoverAction) => {
      if (action.type === "upload") await onUpload(action.file)
      else if (action.type === "remove") await onRemove?.(action.url)
      else await onMakePrimary?.(action.url)
    },
    onSuccess: (_, action) => {
      if (action.type === "upload") {
        setFile(undefined)
        setPreviewUrl("")
        if (inputRef.current) inputRef.current.value = ""
      }
      setStatus(action.type === "remove" ? "Изображение удалено." : "Изображение обновлено.")
    },
  })

  function run(action: CoverAction) {
    setError("")
    setStatus("")
    mutation.mutate(action)
  }

  return (
    <section className="entity-section" id={logo ? undefined : "cover-manager"} aria-labelledby={`${fieldId}-title`}>
      <h2 id={`${fieldId}-title`}>{title}</h2>
      {images.length > 0 && (
        <ul className="cover-gallery">
          {images.map((url, index) => (
            <li key={url} className="min-w-0">
              <div className="cover-frame">
                <PhotoCover photo={{ src: url, width: 640, height: 360, alt: logo ? "Логотип" : `Обложка ${index + 1}` }} decorative={false} />
              </div>
              <div className="project-action-row flex-wrap mt-2">
                {gallery && index === 0 && <span className="reading">Главная</span>}
                {onMakePrimary && index > 0 && (
                  <button type="button" className="btn secondary small" disabled={mutation.isPending}
                    onClick={() => run({ type: "primary", url })}>Сделать главной</button>
                )}
                {onRemove && (
                  <button type="button" className="btn quiet small" disabled={mutation.isPending}
                    onClick={() => { if (window.confirm("Удалить это изображение?")) run({ type: "remove", url }) }}>
                    Удалить
                  </button>
                )}
              </div>
            </li>
          ))}
        </ul>
      )}
      <form className="project-inline-form" onSubmit={(event) => {
        event.preventDefault()
        if (file && !full && !mutation.isPending) run({ type: "upload", file })
      }}>
        <div className="field">
          <label htmlFor={fieldId}>{logo ? "Файл логотипа" : "Изображение обложки"}</label>
          <input ref={inputRef} id={fieldId} type="file" accept={FORMATS.join(",")}
            aria-describedby={`${fieldId}-hint`} disabled={mutation.isPending || full}
            onChange={(event) => {
              const selected = event.target.files?.[0]
              setStatus("")
              mutation.reset()
              const problem = selected && (!FORMATS.includes(selected.type)
                ? "Выбери JPEG, PNG или WebP."
                : selected.size > MAX_BYTES ? "Размер файла должен быть не больше 4 МиБ." : "")
              setError(problem || "")
              setFile(problem ? undefined : selected)
              setPreviewUrl(selected && !problem ? URL.createObjectURL(selected) : "")
              if (problem) event.target.value = ""
            }} />
          <small id={`${fieldId}-hint`}>
            JPEG, PNG или WebP до 4 МиБ.{!logo && " Минимум 640 × 360 px. Для обложки лучше выбрать 1600 × 900 px."}
          </small>
        </div>
        {file && previewUrl && (
          <div className="cover-frame max-w-md">
            <PhotoCover photo={{ src: previewUrl, width: 640, height: 360, alt: "Предпросмотр изображения" }} decorative={false} />
          </div>
        )}
        {full && <p className="reading">В проекте уже пять изображений. Удали одно, чтобы добавить новое.</p>}
        <button type="submit" className="btn primary small" disabled={mutation.isPending || !file || full}>
          {mutation.isPending && mutation.variables?.type === "upload"
            ? "Загружаем…"
            : logo ? "Сохранить логотип"
              : !gallery && images.length ? "Заменить обложку" : "Загрузить обложку"}
        </button>
      </form>
      {error && <p className="field-error" role="alert">{error}</p>}
      {mutation.isError && <p className="field-error" role="alert">{apiErrorMessage(mutation.error)}</p>}
      {status && <p className="reading" role="status">{status}</p>}
    </section>
  )
}
