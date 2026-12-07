
"use client"

import { useEffect, useRef, useState } from "react"
import { useMutation } from "@tanstack/react-query"
import { apiErrorMessage } from "@/services/api-error"
import { PhotoCover } from "./catalog-media"

const FORMATS = ["image/jpeg", "image/png", "image/webp"]
const MAX_BYTES = 4 * 1024 * 1024

type CoverAction = { type: "upload"; file: File } | { type: "remove" | "primary"; url: string }

export function CoverManager({ title, images, onUpload, onRemove, onMakePrimary }: {
  title: string
  images: string[]
  onUpload: (file: File) => Promise<unknown>
  onRemove: (url: string) => Promise<unknown>
  onMakePrimary?: (url: string) => Promise<unknown>
}) {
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
      else if (action.type === "remove") await onRemove(action.url)
      else await onMakePrimary?.(action.url)
    },
    onSuccess: (_, action) => {
      if (action.type === "upload") {
        setFile(undefined)
        setPreviewUrl("")
        if (inputRef.current) inputRef.current.value = ""
      }
      setStatus(action.type === "remove" ? "Изображение удалено." : "Обложка обновлена.")
    },
  })

  function run(action: CoverAction) {
    setError("")
    setStatus("")
    mutation.mutate(action)
  }

  return (
    <section className="entity-section" id="cover-manager" aria-labelledby="cover-manager-title">
      <h2 id="cover-manager-title">{title}</h2>
      {images.length > 0 && (
        <ul className="cover-gallery">
          {images.map((url, index) => (
            <li key={url} className="min-w-0">
              <div className="cover-frame">
                <PhotoCover photo={{ src: url, width: 640, height: 360, alt: `Обложка ${index + 1}` }} decorative={false} />
              </div>
              <div className="project-action-row flex-wrap mt-2">
                {gallery && index === 0 && <span className="reading">Главная</span>}
                {onMakePrimary && index > 0 && (
                  <button type="button" className="btn secondary small" disabled={mutation.isPending}
                    onClick={() => run({ type: "primary", url })}>Сделать главной</button>
                )}
                <button type="button" className="btn quiet small" disabled={mutation.isPending}
                  onClick={() => { if (window.confirm("Удалить это изображение?")) run({ type: "remove", url }) }}>
                  Удалить
                </button>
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
          <label htmlFor="cover-file">Изображение обложки</label>
          <input ref={inputRef} id="cover-file" type="file" accept={FORMATS.join(",")}
            aria-describedby="cover-file-hint" disabled={mutation.isPending || full}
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
          <small id="cover-file-hint">JPEG, PNG или WebP до 4 МиБ. Минимум 640 × 360 px. Для обложки лучше выбрать 1600 × 900 px.</small>
        </div>
        {file && previewUrl && (
          <div className="cover-frame max-w-md">
            <PhotoCover photo={{ src: previewUrl, width: 640, height: 360, alt: "Предпросмотр обложки" }} decorative={false} />
          </div>
        )}
        {full && <p className="reading">В проекте уже пять изображений. Удали одно, чтобы добавить новое.</p>}
        <button type="submit" className="btn primary small" disabled={mutation.isPending || !file || full}>
          {mutation.isPending && mutation.variables?.type === "upload"
            ? "Загружаем…"
            : !gallery && images.length ? "Заменить обложку" : "Загрузить обложку"}
        </button>
      </form>
      {error && <p className="field-error" role="alert">{error}</p>}
      {mutation.isError && <p className="field-error" role="alert">{apiErrorMessage(mutation.error)}</p>}
      {status && <p className="reading" role="status">{status}</p>}
    </section>
  )
}
