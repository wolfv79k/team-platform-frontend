import { expect, test, type Page } from "@playwright/test"

async function login(page: Page, username: string, target: string) {
  await page.goto(target)
  await expect(page).toHaveURL(/\/login\?callbackUrl=/)
  await page.locator("#auth-email").fill(`${username}@example.test`)
  await page.locator('input[name="password"]').fill("test-password")
  await page.getByRole("button", { name: "Войти", exact: true }).click()
}

test("revoking the role blocks an already open admin form", async ({ page, request }) => {
  await login(page, "temporary_admin", "/admin/ideas")
  await page.getByRole("button", { name: "Добавить идею" }).click()
  const dialog = page.getByRole("dialog")
  const name = "Проверка отзыва роли"
  await dialog.getByLabel("Название").fill(name)
  const fixture = `http://127.0.0.1:${process.env.PLAYWRIGHT_BACKEND_PORT || "3108"}`
  expect((await request.post(`${fixture}/fixture/revoke-temporary-admin`)).status()).toBe(204)
  await dialog.getByRole("button", { name: "Сохранить" }).click()
  await expect(dialog.getByRole("alert")).toContainText("Доступ закрыт")
  const ideas = await (await request.get(`${fixture}/api/ideas`)).json()
  expect(ideas.items.map((row: { name: string }) => row.name)).not.toContain(name)
  await page.reload()
  await expect(page).toHaveURL(/\/user$/)
})

test("guest and ordinary user cannot open admin or nested catalog", async ({ page }) => {
  await login(page, "applicant", "/admin/projects")
  await expect(page).toHaveURL(/\/user$/)
  await page.goto("/admin")
  await expect(page).toHaveURL(/\/user$/)
  await expect(page.getByRole("link", { name: "Админ-панель" })).toHaveCount(0)
  for (const route of [
    "/admin/hackathons",
    "/admin/hackathons/1/cover",
    "/admin/projects/1/media",
    "/admin/moderation",
    "/admin/teams",
    "/admin/people",
    "/admin/dictionaries",
  ]) {
    await page.goto(route)
    await expect(page).toHaveURL(/\/user$/)
  }
})

test("admin browses teams and dictionaries and opens media settings", async ({ page }) => {
  await login(page, "moderator", "/admin/dictionaries")
  await expect(page.getByRole("cell", { name: "TypeScript", exact: true })).toBeVisible()
  await page.getByRole("searchbox", { name: "Поиск по справочнику" }).fill("React")
  await expect(page.getByRole("cell", { name: "TypeScript", exact: true })).toHaveCount(0)
  await page.getByRole("button", { name: "Локации", exact: true }).click()
  await expect(page.getByRole("cell", { name: "Санкт-Петербург", exact: true })).toBeVisible()
  await page.getByRole("button", { name: "Роли в проектах и командах" }).click()
  await expect(page.getByRole("cell", { name: "Frontend", exact: true })).toBeVisible()
  await page.getByRole("link", { name: "Команды", exact: true }).click()
  await expect(page.getByRole("link", { name: "Команда капитана", exact: true })).toBeVisible()
  await page.getByRole("link", { name: "Профили", exact: true }).click()
  await expect(page.getByRole("link", { name: "Кандидат", exact: true })).toBeVisible()
  await page.getByRole("link", { name: "Проекты", exact: true }).click()
  await page.getByRole("link", { name: "Изображения проекта Тестовый каталог" }).click()
  await expect(page.getByLabel("Файл логотипа")).toBeVisible()
  await expect(page.getByLabel("Изображение обложки")).toBeVisible()
  await page.getByRole("link", { name: "Хакатоны", exact: true }).click()
  await page.getByRole("link", { name: "Обложка хакатона Хакатон проверки" }).click()
  await page.getByLabel("Изображение обложки").setInputFiles("public/photos/lecture-hall.webp")
  await page.getByRole("button", { name: "Загрузить обложку" }).click()
  await expect(page.getByRole("img", { name: "Обложка 1", exact: true })).toBeVisible()
  page.once("dialog", (dialog) => dialog.accept())
  await page.getByRole("button", { name: "Удалить", exact: true }).click()
  await expect(page.getByRole("status")).toContainText("Изображение удалено.")
  await expect(page.getByRole("img", { name: "Обложка 1", exact: true })).toHaveCount(0)
})

test("admin creates hackathons, moderates content and edits other users' projects", async ({
  page,
  request,
}) => {
  const fixture = `http://127.0.0.1:${process.env.PLAYWRIGHT_BACKEND_PORT || "3108"}`
  const owner = { Authorization: "Bearer mock-1" }
  const postResponse = await request.post(`${fixture}/api/communities/1/posts`, {
    headers: owner,
    data: { title: "Пост для модерации", text: "Текст" },
  })
  expect(postResponse.status()).toBe(201)
  const post = await postResponse.json()
  const commentResponse = await request.post(`${fixture}/api/communities/1/posts/${post.id}/comments`, {
    headers: owner,
    data: { text: "Комментарий для модерации" },
  })
  expect(commentResponse.status()).toBe(201)
  const comment = await commentResponse.json()
  await login(page, "moderator", "/admin/moderation")
  await page.getByRole("button", { name: "Комментарии", exact: true }).click()
  await expect(page.getByText("Комментарий для модерации")).toBeVisible()
  page.once("dialog", (dialog) => dialog.accept())
  await page.getByRole("button", { name: `Удалить комментарий ${comment.id}` }).click()
  await expect(page.getByText("Комментарий для модерации")).toHaveCount(0)
  page.once("dialog", (dialog) => dialog.accept())
  await page.getByRole("button", { name: "Удалить пост Пост для модерации" }).click()
  await expect(page.getByRole("link", { name: "Пост для модерации" })).toHaveCount(0)
  await page.getByRole("link", { name: "Хакатоны", exact: true }).click()
  await expect(page.getByRole("link", { name: "Хакатон проверки", exact: true })).toBeVisible()
  await page.getByRole("button", { name: "Добавить хакатон" }).click()
  await page.getByLabel("Название", { exact: true }).fill("Хакатон админ-панели")
  await page.getByLabel("Начало", { exact: true }).fill("2027-01-20T10:00")
  await page.getByLabel("Окончание", { exact: true }).fill("2027-01-21T18:00")
  await page.getByLabel("Дедлайн регистрации", { exact: true }).fill("2027-01-19T20:00")
  await page.getByRole("button", { name: "Опубликовать хакатон" }).click()
  await expect(page.getByRole("link", { name: "Хакатон админ-панели", exact: true })).toBeVisible()
  await page.getByRole("link", { name: "Проекты", exact: true }).click()
  await page.getByRole("button", { name: "Редактировать Тестовый каталог" }).click()
  await page.getByRole("dialog").getByLabel("Слоган").fill("Проверка админ-редактирования")
  await page.getByRole("dialog").getByRole("button", { name: "Сохранить" }).click()
  await expect(page.getByRole("dialog")).toHaveCount(0)
  const project = await (await request.get(`${fixture}/api/projects/1`)).json()
  expect(project.slogan).toBe("Проверка админ-редактирования")
  // Restore the shared fixture for existing project tests.
  await page.getByRole("button", { name: "Редактировать Тестовый каталог" }).click()
  await page.getByRole("dialog").getByLabel("Слоган").fill("Данные из тестового API")
  await page.getByRole("dialog").getByRole("button", { name: "Сохранить" }).click()
  await expect(page.getByRole("dialog")).toHaveCount(0)
  const extra = await request.post(`${fixture}/api/projects`, {
    headers: owner,
    data: { name: "Проект для удаления админом", roleId: 1 },
  })
  expect(extra.status()).toBe(201)
  await page.getByRole("button", { name: "Обновить таблицу" }).click()
  await page.getByRole("button", { name: "Удалить Проект для удаления админом" }).click()
  await page.getByRole("dialog").getByRole("button", { name: "Удалить", exact: true }).click()
  await expect(page.getByRole("link", { name: "Проект для удаления админом" })).toHaveCount(0)
  await page.setViewportSize({ width: 390, height: 844 })
  for (const [path, heading] of [
    ["hackathons", "Хакатоны"],
    ["moderation", "Модерация публикаций"],
  ]) {
    await page.goto(`/admin/${path}`)
    await expect(page.getByRole("heading", { name: heading, exact: true })).toBeVisible()
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  }
})

test("admin dashboard, catalogs, ownership, CRUD, mobile and sign-out", async ({ page }) => {
  await login(page, "moderator", "/admin")
  await expect(page.getByRole("heading", { name: "Динамика публикаций" })).toBeVisible()
  await page.getByLabel("Период аналитики").selectOption("7")
  await expect(page.getByLabel("День для просмотра").locator("option")).toHaveCount(7)
  if (process.env.ADMIN_SCREENSHOT)
    await page.screenshot({ path: process.env.ADMIN_SCREENSHOT, fullPage: true })
  for (const [kind, title, singular] of [
    ["projects", "Проекты", "проект"],
    ["ideas", "Идеи", "идею"],
    ["communities", "Сообщества", "сообщество"],
  ]) {
    await page
      .getByRole("navigation", { name: "Администрирование" })
      .getByRole("link", { name: title })
      .click()
    if (kind === "projects") {
      await expect(page.getByRole("button", { name: "Редактировать Тестовый каталог" })).toBeVisible()
    } else {
      await expect(page.getByText("Просмотр", { exact: true }).first()).toBeVisible()
    }
    await page.getByRole("button", { name: `Добавить ${singular}` }).click()
    const dialog = page.getByRole("dialog")
    const name = `Админ ${kind}`
    await dialog.getByLabel("Название").fill(name)
    if (kind === "projects") await dialog.getByLabel("Роль автора").selectOption("1")
    await dialog.getByRole("button", { name: "Сохранить" }).click()
    await expect(dialog).toHaveCount(0)
    await page.getByRole("button", { name: `Редактировать ${name}` }).click()
    await dialog.getByLabel("Название").fill(name + " 2")
    if (kind === "projects") await dialog.getByLabel("Статус").selectOption("IN_PROGRESS")
    await dialog.getByRole("button", { name: "Сохранить" }).click()
    await expect(dialog).toHaveCount(0)
    await page.getByRole("searchbox").fill(name + " 2")
    await page.getByRole("button", { name: `Удалить ${name} 2` }).click()
    await dialog.getByRole("button", { name: "Отмена" }).click()
    await page.getByRole("button", { name: `Удалить ${name} 2` }).click()
    await dialog.getByRole("button", { name: "Удалить", exact: true }).click()
    await expect(dialog).toHaveCount(0)
    await expect(page.getByRole("link", { name: name + " 2", exact: true })).toHaveCount(0)
  }
  await page.setViewportSize({ width: 390, height: 844 })
  await page.getByRole("link", { name: "Обзор", exact: true }).click()
  await expect(page.getByRole("heading", { name: "Статусы проектов" })).toBeVisible()
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBeLessThanOrEqual(390)
  await page.getByRole("link", { name: "На платформу" }).click()
  await expect(page).toHaveURL(/\/user$/)
  await page.getByRole("link", { name: "Панель", exact: true }).click()
  await page.getByRole("button", { name: "Выйти из аккаунта" }).click()
  await expect(page).toHaveURL(/\/login$/)
  await page.goto("/admin/ideas")
  await expect(page).toHaveURL(/\/login\?callbackUrl=/)
})
