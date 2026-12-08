"use server"
import { signOut } from "@/auth"
import { getAdminAccess } from "@/services/admin-access.server"
import { authApi } from "@/services/auth.api"
import { isKind, type Kind } from "@/shared/lib/admin-catalog"
import { ProjectStatus } from "@/types/enums"
import { apiEndpoints } from "@/services/apiEndpoints"

export async function leaveAccount() {
  await signOut({ redirectTo: "/login" })
}

export async function saveAdminRecord(
  kind: Kind,
  operation: "create" | "edit" | "delete",
  id: number | null,
  form: FormData,
) {
  const access = await getAdminAccess()
  if (access.state !== "admin")
    return {
      error:
        access.state === "unavailable"
          ? "Сервер не подтвердил права. Повторите попытку."
          : "Доступ закрыт. Проверьте аккаунт и обновите страницу.",
    }
  if (!isKind(kind) || !["create", "edit", "delete"].includes(operation))
    return { error: "Неизвестное действие." }
  if (operation !== "create" && (!Number.isSafeInteger(id) || !id || id < 1))
    return { error: "Некорректный номер записи." }
  const body: Record<string, string | number | string[]> = {}
  if (operation !== "delete") {
    const name = form.get("name")
    const description = form.get("description")
    if (
      typeof name !== "string" ||
      !name.trim() ||
      name.trim().length > 100 ||
      typeof description !== "string"
    )
      return { error: "Введите название длиной до 100 символов и проверьте описание." }
    body.name = name.trim()
    body.description = description.trim()
    if (kind === "projects") {
      for (const field of ["slogan", "projectUrl", "videoUrl"] as const) {
        const value = form.get(field)
        if (value === null) continue
        if (typeof value !== "string" || (field === "slogan" && value.length > 160))
          return { error: "Проверьте поля проекта." }
        if (
          field !== "slogan" &&
          value.trim() &&
          (!/^https?:\/\//i.test(value.trim()) || !URL.canParse(value.trim()))
        )
          return { error: "Введите корректные ссылки проекта." }
        body[field] = value.trim()
      }
      const partners = form.get("partners")
      if (typeof partners === "string")
        body.partners = partners.split(/\r?\n/).map((partner) => partner.trim()).filter(Boolean)
    }
    if (kind === "projects" && operation === "create") {
      const role = Number(form.get("roleId"))
      if (!Number.isSafeInteger(role) || role < 1) return { error: "Выберите роль автора проекта." }
      body.roleId = role
    }
    if (kind === "projects" && operation === "edit") {
      const status = form.get("status")
      if (!Object.values(ProjectStatus).some((value) => value === status))
        return { error: "Выберите статус проекта." }
      body.status = String(status)
    }
  }
  try {
    const response = await authApi(operation === "create" ? kind : `${kind}/${id}`, {
      method: { create: "POST", edit: "PATCH", delete: "DELETE" }[operation],
      headers: { Authorization: `Bearer ${access.token}`, "Content-Type": "application/json" },
      body: operation === "delete" ? undefined : JSON.stringify(body),
    })
    if (response.ok) return { success: true }
    if (response.status === 403) return { error: "Недостаточно прав для изменения записи." }
    if (response.status === 401) return { error: "Сессия истекла. Войдите снова." }
    if (response.status === 404) return { error: "Запись уже недоступна. Обновите таблицу." }
    const details = await response.json().catch(() => null)
    return {
      error:
        response.status < 500 && typeof details?.error === "string"
          ? details.error
          : "Сервер отклонил изменение.",
    }
  } catch {
    return { error: "Не удалось подтвердить результат. Проверьте таблицу перед повтором." }
  }
}

export async function createAdminHackathon(form: FormData) {
  const access = await getAdminAccess()
  if (access.state !== "admin") return { error: "Доступ закрыт. Проверьте аккаунт." }
  const value = (key: string) => {
    const entry = form.get(key)
    return typeof entry === "string" ? entry.trim() : ""
  }
  const name = value("name")
  const start = new Date(value("startDate") + "+03:00")
  const end = new Date(value("endDate") + "+03:00")
  const deadline = new Date(value("registrationDeadline") + "+03:00")
  if (
    !name ||
    name.length > 255 ||
    [start, end, deadline].some((date) => !Number.isFinite(date.getTime()))
  )
    return { error: "Проверьте название и даты." }
  if (end <= start || deadline > start)
    return { error: "Окончание должно быть позже начала, дедлайн — не позже начала." }
  const organizerUrl = value("organizerUrl")
  if (organizerUrl && (!/^https?:\/\//i.test(organizerUrl) || !URL.canParse(organizerUrl)))
    return { error: "Укажите корректную ссылку организатора." }
  return adminWrite(access.token, "hackathons", "POST", {
    name,
    description: value("description"),
    location: value("location"),
    organizerUrl,
    startDate: start.toISOString(),
    endDate: end.toISOString(),
    registrationDeadline: deadline.toISOString(),
  })
}

export async function removeAdminContent(communityId: number, postId: number, commentId?: number) {
  const access = await getAdminAccess()
  if (access.state !== "admin") return { error: "Доступ закрыт. Проверьте аккаунт." }
  const ids = commentId === undefined ? [communityId, postId] : [communityId, postId, commentId]
  if (ids.some((id) => !Number.isSafeInteger(id) || id < 1 || id > 2147483647))
    return { error: "Некорректный номер записи." }
  const path =
    commentId === undefined
      ? apiEndpoints.admin.post(communityId, postId)
      : apiEndpoints.admin.comment(communityId, postId, commentId)
  return adminWrite(access.token, path.slice("/api/".length), "DELETE")
}

async function adminWrite(
  token: string,
  path: string,
  method: "POST" | "DELETE",
  body?: Record<string, string>,
) {
  try {
    const response = await authApi(path, {
      method,
      headers: { Authorization: `Bearer ${token}`, "Content-Type": "application/json" },
      body: body ? JSON.stringify(body) : undefined,
    })
    if (response.ok) return { success: true }
    if (response.status === 403 || response.status === 401)
      return { error: "Доступ закрыт. Проверьте аккаунт." }
    if (response.status === 404) return { error: "Запись не найдена. Обновите список." }
    const details = await response.json().catch(() => null)
    return {
      error:
        response.status < 500 && typeof details?.error === "string"
          ? details.error
          : "Сервер отклонил действие.",
    }
  } catch {
    return { error: "Не удалось подтвердить результат. Обновите список перед повтором." }
  }
}
