import { expect, test, type APIRequestContext } from "@playwright/test"

const fixture = `http://127.0.0.1:${process.env.PLAYWRIGHT_BACKEND_PORT || "3108"}`

async function stats(request: APIRequestContext) {
  return (await request.get(`${fixture}/fixture/session-stats`)).json()
}

async function login(request: APIRequestContext) {
  const { csrfToken } = await (await request.get("/api/auth/csrf")).json()
  const response = await request.post("/api/auth/callback/credentials", {
    form: { csrfToken, email: "session_test@example.test", password: "test-password", callbackUrl: "/user" },
    maxRedirects: 0,
  })
  expect(response.status()).toBe(302)
  expect(response.headers().location).toContain("/user")
}

test("server-rendered pages refresh expired access tokens and admin logout revokes the session", async ({ page, request }) => {
  const before = await stats(request)
  await login(page.request)
  await page.goto("/admin")
  await expect(page.getByRole("button", { name: "Выйти из аккаунта" })).toBeVisible()
  expect((await stats(request)).refreshRequests - before.refreshRequests).toBe(1)

  await page.reload()
  await expect(page.getByRole("button", { name: "Выйти из аккаунта" })).toBeVisible()
  expect((await stats(request)).refreshRequests - before.refreshRequests).toBe(1)
  const session = await (await page.request.get("/api/auth/session")).json()
  expect(session.accessToken).toBeTruthy()
  expect(session.refreshToken).toBeUndefined()

  await page.getByRole("button", { name: "Выйти из аккаунта" }).click()
  await expect(page).toHaveURL(/\/login$/)
  expect((await stats(request)).logoutRequests - before.logoutRequests).toBe(1)
  await page.goto("/admin")
  await expect(page).toHaveURL(/\/login\?callbackUrl=/)
})

test("parallel session reads share rotation and retry after temporary backend failure", async ({ page, request }) => {
  await login(page.request)
  await request.post(`${fixture}/fixture/refresh-unavailable?enabled=true`)
  try {
    const unavailable = await (await page.request.get("/api/auth/session")).json()
    expect(unavailable.error).toBe("RefreshUnavailable")
    expect(unavailable.accessToken).toBeUndefined()
  } finally {
    await request.post(`${fixture}/fixture/refresh-unavailable?enabled=false`)
  }
  const before = await stats(request)
  const sessions = await Promise.all(Array.from({ length: 3 }, async () =>
    (await page.request.get("/api/auth/session")).json(),
  ))
  expect(sessions[0].accessToken).toBeTruthy()
  expect(sessions.every(session => session.accessToken === sessions[0].accessToken && !session.error)).toBe(true)
  expect(sessions.every(session => !session.refreshToken)).toBe(true)
  expect((await stats(request)).refreshRequests - before.refreshRequests).toBe(1)
  await page.goto("/admin")
  await expect(page.getByRole("button", { name: "Выйти из аккаунта" })).toBeVisible()
  await page.goto("/user")
  await page.getByRole("button", { name: "Выйти", exact: true }).click()
  await expect(page).toHaveURL(/\/$/)
  expect((await stats(request)).logoutRequests - before.logoutRequests).toBe(1)
})
