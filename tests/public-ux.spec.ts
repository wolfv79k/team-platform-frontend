import { expect, test } from "@playwright/test"

test("the mobile home offers keyboard access to the catalogs", async ({ page }) => {
  for (const width of [320, 390, 768]) {
    await page.setViewportSize({ width, height: 844 })
    await page.goto("/")
    await expect(page).toHaveTitle("Главная · TeamPlatform")
    const menu = page.getByRole("button", { name: "Открыть меню" })
    await menu.press("Enter")
    const dialog = page.getByRole("dialog", { name: "Разделы" })
    await expect(dialog.getByRole("link", { name: "Проекты" })).toHaveAttribute("href", "/projects")
    await expect(dialog.getByRole("link", { name: "Идеи" })).toHaveAttribute("href", "/ideas")
    await expect(dialog.getByRole("link", { name: "Сообщества" })).toHaveAttribute("href", "/communities")
    await page.keyboard.press("Escape")
    await expect(dialog).toBeHidden()
    await expect(menu).toBeFocused()
    await page.getByRole("link", { name: "Смотреть проекты" }).click()
    await expect(page).toHaveTitle("Проекты · TeamPlatform")
  }
})

for (const [path, resource] of [
  ["/projects", "projects"],
  ["/teams", "teams"],
  ["/directory/people", "users"],
  ["/ideas", "ideas"],
  ["/communities", "communities"],
  ["/events", "hackathons"],
]) {
  test(`the ${resource} catalog stacks cards of different heights`, async ({ page }) => {
    const longText = "Длинное описание карточки\n".repeat(5) + "Конец описания"
    await page.route((url) => url.pathname === `/backend/api/${resource}`, async (route) => {
      const sample = resource === "users"
        ? { id: 1, name: "Автор", username: "owner", userSkills: [], location: { name: "Онлайн" } }
        : (await (await route.fetch()).json()).items[0]
      const cover = new URL("/photos/working-table.webp", route.request().url()).href
      await route.fulfill({
        json: {
          items: [
            { ...sample, description: "Краткое описание", slogan: null, bio: "Краткое описание" },
            { ...sample, id: 10000, name: "Длинныйзаголовок".repeat(5), description: longText,
              slogan: null, bio: longText, username: "catalog_sample",
              coverImageUrl: cover, coverImageUrls: [cover] },
          ],
          total: 2,
          page: 1,
          limit: 12,
        },
      })
    })

    await page.setViewportSize({ width: 1440, height: 900 })
    await page.goto(path)
    const cards = page.locator(".catalog-list .catalog-card")
    await expect(cards).toHaveCount(2)
    const longCard = cards.filter({ hasText: "Конец описания" })
    await expect(longCard).toHaveCount(1)

    for (const width of [1440, 320]) {
      await page.setViewportSize({ width, height: 900 })
      const layout = await cards.evaluateAll((elements) => {
        const [first, second] = elements.map((card) => card.getBoundingClientRect())
        const list = elements[0].closest(".catalog-stack")!.getBoundingClientRect()
        return {
          aligned: first.left === list.left && second.left === list.left &&
            first.right === list.right && second.right === list.right,
          stacked: first.bottom <= second.top && first.height !== second.height,
          fits: elements.every((card) => card.scrollWidth <= card.clientWidth),
        }
      })
      expect(layout).toEqual({ aligned: true, stacked: true, fits: true })
      const description = longCard.locator(".catalog-card-description")
      expect(await description.evaluate((element) => element.scrollHeight <= element.clientHeight)).toBe(true)
    }
  })
}

test("registration fits at 320px and explains password errors at the field", async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 844 })
  const response = await page.goto("/register")
  expect(response?.headers()["content-security-policy"]).toContain("frame-ancestors 'self'")
  await expect(page).toHaveTitle("Регистрация · TeamPlatform")
  const header = page.getByRole("banner")
  const headerFits = await header.locator("a:visible, button:visible").evaluateAll((controls) =>
    controls.every((control) => {
      const bounds = control.getBoundingClientRect()
      return bounds.left >= 0 && bounds.right <= document.documentElement.clientWidth
    }),
  )
  expect(headerFits).toBe(true)

  const form = page.getByRole("main")
  const password = form.getByLabel(/^Пароль\s*\*?$/)
  await expect(password).toHaveAccessibleDescription(/Минимум 8 символов, максимум 72 байта/)
  await expect(form.getByRole("link", { name: "Войдите" })).toHaveCSS("text-decoration-line", "underline")
  await form.getByLabel("Адрес электронной почты").fill("registration@example.test")
  await password.fill("я".repeat(37))
  await form.getByLabel("Username").fill("registration_test")
  await form.getByLabel("Город").selectOption({ index: 1 })
  await form.getByRole("button", { name: "Создать профиль" }).click()
  await expect(form.getByRole("alert")).toHaveText(/уложитесь в 72 байта/)
  await expect(password).toHaveAttribute("aria-invalid", "true")
  await expect(password).toBeFocused()
  await password.fill("test-password")
  await expect(password).not.toHaveAttribute("aria-invalid")
})

test("project search resets pagination and survives reload and browser Back", async ({ page }) => {
  await page.goto("/projects?status=RECRUITMENT&page=2")
  const search = page.getByRole("searchbox", { name: "Поиск по проектам" })
  await search.focus()
  await expect(search).toHaveCSS("box-shadow", "none")
  await expect(page.locator("label.searchbox")).toHaveCSS("outline-style", "solid")
  await search.pressSequentially("Тестовый")
  await expect(search).toHaveValue("Тестовый")
  await expect.poll(() => Object.fromEntries(new URL(page.url()).searchParams)).toEqual({
    q: "Тестовый",
    status: "RECRUITMENT",
  })
  const project = page.getByRole("link", { name: "Тестовый каталог" })
  await expect(project).toBeVisible()
  await page.reload()
  await expect(search).toHaveValue("Тестовый")
  await project.click()
  await expect(page).toHaveURL(/\/projects\/\d+$/)
  await page.goBack()
  await expect(search).toHaveValue("Тестовый")
  await expect(page.getByRole("button", { name: "Набор в команду" })).toHaveAttribute("aria-pressed", "true")
})

test("the mobile profile exposes its actions and project creation returns to its source", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await page.goto("/login?callbackUrl=/user")
  await page.locator("#auth-email").fill("owner@example.test")
  await page.locator("#auth-password").fill("test-password")
  await page.getByRole("button", { name: "Войти", exact: true }).click()
  await expect(page).toHaveURL(/\/user$/, { timeout: 30_000 })

  const header = page.locator(".personal-profile-header")
  await expect(header.getByRole("link", { name: "Главная" })).toHaveAttribute("href", "/")
  const theme = header.getByRole("button", { name: "Сменить тему" })
  await theme.click()
  await expect(page.locator("html")).toHaveClass(/\bdark\b/)
  await theme.click()
  await expect(page.locator("html")).not.toHaveClass(/\bdark\b/)
  await page.getByRole("link", { name: "Добавить навык" }).click()
  await expect(page).toHaveURL(/#profile-skills$/)
  await expect(page.locator("#profile-skills")).toBeInViewport()
  await page.goBack()

  await page.getByRole("navigation", { name: "Разделы профиля" }).getByRole("button", { name: "Проекты" }).click()
  const create = page.getByRole("link", { name: "Создать проект", exact: true })
  await create.click()
  await expect(page).toHaveURL(/\/projects\/new\?from=profile$/)
  await page.getByRole("link", { name: "Назад", exact: true }).click()
  await expect(page).toHaveURL(/\/user\?tab=projects$/)

  await create.click()
  await page.getByRole("link", { name: "Отмена", exact: true }).click()
  await expect(page).toHaveURL(/\/user\?tab=projects$/)

  await page.goto("/projects/new")
  await page.getByRole("link", { name: "Назад", exact: true }).click()
  await expect(page).toHaveURL(/\/projects$/)
})
