import { expect, test, type Page } from "@playwright/test"

async function signIn(page: Page, username: string, target: string) {
  await page.goto(`/login?callbackUrl=${encodeURIComponent(target)}`)
  await page.locator("#auth-email").fill(`${username}@example.test`)
  await page.locator('input[name="password"]').fill("test-password")
  await page.getByRole("button", { name: "Войти", exact: true }).click()
  await expect(page).toHaveURL(new RegExp(`${target}$`), { timeout: 30_000 })
}

test("the captain sees only real teams and can register for a hackathon", async ({ page }) => {
  await page.goto("/teams")
  await expect(page.getByRole("heading", { name: "Мои команды" })).toBeVisible()
  await signIn(page, "owner", "/teams")
  await expect(page.getByRole("link", { name: "Команда капитана" })).toBeVisible()
  await expect(page.getByRole("link", { name: "Команда кандидата" })).toHaveCount(0)
  await page.setViewportSize({ width: 390, height: 844 })
  await expect
    .poll(() => page.evaluate(() => document.documentElement.scrollWidth))
    .toBeLessThanOrEqual(390)
  await page.getByRole("link", { name: "Команда капитана" }).click()
  await expect(page.getByRole("heading", { name: "Команда капитана" })).toBeVisible()
  await page.getByRole("link", { name: "Найти хакатон" }).click()
  await expect(page.getByRole("heading", { name: "Хакатон проверки" })).toBeVisible()
  await page.getByRole("button", { name: "Открыта регистрация" }).click()
  await expect(page.getByRole("heading", { name: "Завершённый хакатон" })).toHaveCount(0)
  await page.getByRole("link", { name: "Хакатон проверки" }).click()
  await expect(page.locator("#hackathon-team")).toBeVisible()
  await expect(page.locator("#hackathon-team option")).toHaveCount(2)
  await page.locator("#hackathon-team").selectOption("1")
  await page.getByRole("button", { name: "Зарегистрировать команду" }).click()
  await expect(page.getByText("Регистрация команды подтверждена.")).toBeVisible()
  await page.reload()
  await page.locator("#hackathon-team").selectOption("1")
  await page.getByRole("button", { name: "Зарегистрировать команду" }).click()
  await expect(page.getByText("Регистрация команды подтверждена.")).toBeVisible()
  await page.goto("/events/2")
  await expect(page.getByText("Регистрация закрыта", { exact: true })).toBeVisible()
  await expect(page.locator("#hackathon-team")).toHaveCount(0)
  await page.goto("/events/new")
  await expect(
    page.getByRole("heading", { name: "Создавать хакатоны могут администраторы" }),
  ).toBeVisible()
})

test("administrator can publish a hackathon with a registration deadline", async ({ page }) => {
  await signIn(page, "moderator", "/events")
  await page.getByRole("link", { name: "Создать хакатон" }).click()
  const date = (days: number) => new Date(Date.now() + days * 86_400_000).toISOString().slice(0, 16)
  await page.locator("#name").fill("Хакатон администрирования")
  await page.locator("#description").fill("Описание нового события")
  await page.locator("#location").fill("Санкт-Петербург")
  await page.locator("#organizerUrl").fill("https://example.test")
  await page.locator("#startDate").fill(date(10))
  await page.locator("#endDate").fill(date(9))
  await page.locator("#registrationDeadline").fill(date(5))
  await page.getByRole("button", { name: "Создать хакатон" }).click()
  await expect(page.locator(".project-form-error")).toContainText(
    "Окончание должно быть позже начала",
  )
  await page.locator("#endDate").fill(date(12))
  await page.getByRole("button", { name: "Создать хакатон" }).click()
  await expect(page.getByRole("heading", { name: "Хакатон администрирования" })).toBeVisible()
  await expect(page.getByText("Дедлайн регистрации", { exact: true })).toBeVisible()
  await page.goto("/events")
  await expect(page.getByRole("heading", { name: "Хакатон администрирования" })).toBeVisible()
})
