import { expect, test, type Page } from "@playwright/test"

async function signIn(page: Page, username: string, target: string) {
  await page.goto(`/login?callbackUrl=${encodeURIComponent(target)}`)
  await page.locator("#auth-email").fill(`${username}@example.test`)
  await page.locator('input[name="password"]').fill("test-password")
  await page.getByRole("button", { name: "Войти", exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`${target}$`), { timeout: 30_000 })
}

test("community posts, member comments and administrator moderation use the backend", async ({
  browser,
  baseURL,
}) => {
  const owner = await browser.newContext({ baseURL })
  const member = await browser.newContext({ baseURL })
  const moderator = await browser.newContext({ baseURL })
  try {
    const authorPage = await owner.newPage()
    const memberPage = await member.newPage()
    const adminPage = await moderator.newPage()
    await signIn(authorPage, "owner", "/communities/1")
    await authorPage.getByRole("link", { name: "Написать пост" }).click()
    await authorPage.locator("#title").fill("Публикация проверки")
    await authorPage.locator("#text").fill("Текст из формы публикации")
    await authorPage.getByRole("button", { name: "Опубликовать" }).click()
    await expect(authorPage.getByRole("heading", { name: "Публикация проверки" })).toBeVisible()
    const path = new URL(authorPage.url()).pathname
    await memberPage.goto(path)
    await expect(memberPage.getByText("Текст из формы публикации")).toBeVisible()
    await expect(
      memberPage.getByRole("link", { name: "Войти, чтобы комментировать" }),
    ).toBeVisible()
    await signIn(memberPage, "applicant", path)
    await memberPage.locator("#comment-text").fill("Пробный комментарий")
    await memberPage.getByRole("button", { name: "Отправить" }).click()
    await expect(memberPage.locator(".field-error[role=alert]")).toContainText(
      "Комментировать могут только участники",
    )
    await memberPage.goto("/communities/1")
    await memberPage.getByRole("button", { name: "Вступить", exact: true }).click()
    await expect(memberPage.getByText("Ты участник", { exact: true })).toBeVisible()
    await memberPage.getByRole("link", { name: "Публикация проверки" }).click()
    await memberPage.locator("#comment-text").fill("Комментарий участника")
    await memberPage.getByRole("button", { name: "Отправить" }).click()
    await expect(memberPage.getByText("Комментарий участника", { exact: true })).toBeVisible()
    await memberPage.reload()
    await expect(memberPage.getByText("Комментарий участника", { exact: true })).toBeVisible()
    await signIn(adminPage, "moderator", path)
    adminPage.once("dialog", (dialog) => dialog.accept())
    await adminPage.getByRole("button", { name: "Удалить комментарий" }).click()
    await expect(adminPage.getByText("Комментарий участника", { exact: true })).toHaveCount(0)
    adminPage.once("dialog", (dialog) => dialog.accept())
    await adminPage.getByRole("button", { name: "Удалить публикацию" }).click()
    await expect(adminPage).toHaveURL(/\/communities\/1$/)
    await expect(adminPage.getByRole("link", { name: "Публикация проверки" })).toHaveCount(0)
    await authorPage.goto(path)
    await expect(authorPage.getByRole("heading", { name: "Публикация не найдена" })).toBeVisible()
    await memberPage.goto("/communities/1")
    await memberPage.getByRole("button", { name: "Выйти", exact: true }).click()
  } finally {
    await owner.close()
    await member.close()
    await moderator.close()
  }
})

test("notifications and my projects load the authenticated user's data", async ({ page }) => {
  await signIn(page, "owner", "/projects")
  await page.getByRole("button", { name: "Мои проекты" }).click()
  await expect(page.getByRole("heading", { name: "Тестовый каталог" })).toBeVisible()
  await page.getByRole("button", { name: "Уведомления", exact: true }).click()
  const dialog = page.getByRole("dialog", { name: "Уведомления" })
  await expect(dialog.getByRole("heading", { name: "Новая заявка в проект" })).toBeVisible()
  await dialog.getByRole("button", { name: "Непрочитанные" }).click()
  await expect(dialog.getByRole("button", { name: "Отметить прочитанным" })).toBeVisible()
  await dialog.getByRole("button", { name: "Отметить прочитанным" }).click()
  await expect(dialog.getByText("Уведомлений пока нет.")).toBeVisible()
  await dialog.getByRole("button", { name: "Все", exact: true }).click()
  await dialog.getByRole("link", { name: "Открыть" }).click()
  await expect(page).toHaveURL(/\/projects\/1\?tab=applications$/)
  await expect(page.getByRole("button", { name: "Заявки и приглашения" })).toHaveAttribute(
    "aria-pressed",
    "true",
  )
  await page.reload()
  await page.getByRole("button", { name: "Уведомления", exact: true }).click()
  await expect(dialog.getByRole("button", { name: "Отметить прочитанным" })).toHaveCount(0)
  await expect(dialog.getByText("Все уведомления прочитаны")).toBeVisible()
})
