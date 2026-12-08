// Local, disposable contract fixture. It never connects to the deployed API or DB.
import { createServer } from "node:http"
import { randomUUID } from "node:crypto"

const now = "2026-11-21T12:00:00.000Z"
const makeUser = (id, username, name) => ({
  id,
  username,
  name,
  email: `${username}@example.test`,
  bio: null,
  avatarUrl: null,
  role: "USER",
  createdAt: now,
  locationId: 1,
})
const users = [makeUser(1, "owner", "Автор"), makeUser(2, "applicant", "Кандидат")]
users.push({ ...makeUser(3, "moderator", "Администратор"), role: "ADMIN" })
const temporaryAdmin = { ...makeUser(4, "temporary_admin", "Временный администратор"), role: "ADMIN" }
users.push(temporaryAdmin)
const sessionUser = { ...makeUser(5, "session_test", "Проверка сессии"), role: "ADMIN" }
users.push(sessionUser)
const refreshSessions = new Map()
const accessTokens = new Map()
let refreshRequests = 0
let logoutRequests = 0
let refreshUnavailable = false

function issueTokens(session, lifetime) {
  const token = randomUUID()
  const refreshToken = randomUUID()
  const expiresAt = Date.now() + lifetime
  session.refreshToken = refreshToken
  refreshSessions.set(refreshToken, session)
  accessTokens.set(token, expiresAt)
  return { token, refreshToken, accessTokenExpiresAt: new Date(expiresAt).toISOString() }
}
const skills = [
  { id: 1, name: "React" },
  { id: 2, name: "TypeScript" },
]
const roles = [
  { id: 1, name: "Frontend" },
  { id: 2, name: "Backend" },
]
const userSkills = new Map()
const userSocialLinks = new Map()
const projects = []
const applications = []
const ideas = [
  {
    id: 1,
    name: "Идея проверки",
    description: "Идея из базы",
    authorId: 1,
    author: users[0],
    projectId: null,
    createdAt: now,
  },
]
const communities = [
  { id: 1, name: "Сообщество проверки", description: "Сообщество из базы", creatorId: 1, createdAt: now, members: new Set([1]) },
]
function makeTeam(id, name, captainId, description = null, recruitmentOpen = false) {
  return {
    id, name, description, captainId, createdAt: now, recruitmentOpen,
    teamMembers: [{ userId: captainId, role: "MEMBER", contribution: null, user: users.find(user => user.id === captainId) }],
    teamSkills: [], openRoles: [], projects: [],
  }
}
const teams = [
  makeTeam(1, "Команда капитана", 1, "Команда из API", true),
  makeTeam(2, "Команда кандидата", 2),
]
teams[0].teamSkills.push({ skillLevel: "MIDDLE", skill: skills[0] })
teams[0].openRoles.push({ roleId: 1, role: roles[0], slots: 2, description: "Разработка интерфейса" })
const teamApplications = []

const future = (days) => new Date(Date.now() + days * 86400000).toISOString()
const hackathons = [
  { id: 1, name: "Хакатон проверки", description: "Событие из API", startDate: future(10), endDate: future(12), registrationDeadline: future(5), location: "Онлайн", organizerUrl: "https://example.test" },
  { id: 2, name: "Завершённый хакатон", description: null, startDate: future(-10), endDate: future(-8), registrationDeadline: future(-12), location: null, organizerUrl: null },
]
const registrations = new Set()
const posts = []
const comments = []
const notifications = [
  { id: 1, recipientId: 1, entityId: 1, projectId: 1, type: "PROJECT_REQUEST", text: "Заявка на участие в проекте", isRead: false, createdAt: now },
  { id: 2, recipientId: 2, entityId: 2, projectId: null, type: "PROJECT_INVITATION", text: "Приглашение в проект", isRead: false, createdAt: now },
]
let nextHackathonId = 3
let nextPostId = 1
let nextCommentId = 1
let nextIdeaId = 2
let nextCommunityId = 2
let nextProjectId = 1
let nextApplicationId = 1
function addProject(authorId, body) {
  const item = {
    id: nextProjectId++,
    name: body.name,
    description: body.description ?? null,
    slogan: body.slogan ?? null,
    status: body.portfolioOnly ? "ENDED" : "RECRUITMENT",
    portfolioOnly: body.portfolioOnly === true,
    authorId,
    author: users.find((user) => user.id === authorId),
    createdAt: now,
    projectUrl: body.projectUrl ?? null,
    logoUrl: null,
    videoUrl: body.videoUrl ?? null,
    coverImageUrls: [],
    partners: body.partners ?? [],
    projectMembers: [],
    projectSkills: [],
    projectOpenRoles: [],
  }
  item.projectMembers.push(member(item.id, authorId, body.roleId))
  projects.push(item)
  return item
}
function member(projectId, userId, roleId) {
  return {
    projectId,
    userId,
    roleId,
    contribution: null,
    user: users.find((user) => user.id === userId),
    role: roles.find((role) => role.id === roleId),
  }
}
addProject(1, { name: "Тестовый каталог", slogan: "Данные из тестового API", roleId: 1 })
projects[0].projectSkills.push({ projectId: 1, skillId: 1, skillLevel: "MIDDLE", skill: skills[0] })
projects[0].projectOpenRoles.push({ projectId: 1, roleId: 2, slots: 2, role: roles[1] })

const server = createServer(async (req, res) => {
  // Imitate a deployed API that only allows the production origin, not localhost.
  res.setHeader("Access-Control-Allow-Origin", "https://frontend.example.test")
  res.setHeader("Access-Control-Allow-Headers", "Authorization, Content-Type")
  res.setHeader("Access-Control-Allow-Methods", "GET, POST, PATCH, PUT, DELETE, OPTIONS")
  const send = (status, data) => {
    res.statusCode = status
    if (data === undefined) return res.end()
    res.setHeader("Content-Type", "application/json")
    res.end(JSON.stringify(data))
  }
  const fail = (status, error) => send(status, { error })
  if (req.method === "OPTIONS") return send(204)
  const url = new URL(req.url, "http://localhost")
  const segments = url.pathname.split("/").filter(Boolean)
  const [, resource, id, sub, arg] = segments
  const accessToken = req.headers.authorization?.replace(/^Bearer /, "")
  const auth = (accessTokens.get(accessToken) > Date.now() ? sessionUser : undefined) ??
    users.find((user) => req.headers.authorization === `Bearer mock-${user.id}`)
  const method = req.method
  if (url.pathname === "/fixture/revoke-temporary-admin" && method === "POST") {
    temporaryAdmin.role = "USER"
    return send(204)
  }
  if (url.pathname === "/fixture/session-stats") return send(200, { refreshRequests, logoutRequests })
  if (url.pathname === "/fixture/refresh-unavailable" && method === "POST") {
    refreshUnavailable = url.searchParams.get("enabled") === "true"
    return send(204)
  }
  if (url.pathname === "/media/test.png") {
    res.setHeader("Content-Type", "image/png")
    return res.end(
      Buffer.from(
        "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+X9m8AAAAASUVORK5CYII=",
        "base64",
      ),
    )
  }
  const chunks = []
  for await (const chunk of req) chunks.push(chunk)
  const rawBody = Buffer.concat(chunks).toString()
  const multipart = req.headers["content-type"]?.startsWith("multipart/form-data;")
  const body = rawBody && !multipart ? JSON.parse(rawBody) : {}
  const paginate = (items) => {
    const page = Number(url.searchParams.get("page") || 1)
    const limit = Math.min(Number(url.searchParams.get("limit") || 10), 50)
    return { items: items.slice((page - 1) * limit, page * limit), page, limit, total: items.length }
  }
  if (resource === "health") return send(200, { status: "ok" })
  if (resource === "skills") return send(200, skills)
  if (resource === "roles") return send(200, roles)
  if (resource === "locations") return send(200, [{ id: 1, name: "Санкт-Петербург" }])
  if (resource === "auth" && id === "login" && method === "POST") {
    const user = users.find((user) => user.email === body.email)
    if (!user || body.password !== "test-password") return fail(401, "Invalid credentials")
    if (user === sessionUser) return send(200, { user, ...issueTokens({ revoked: false }, -1000) })
    return send(200, { user, token: `mock-${user.id}` })
  }
  if (resource === "auth" && id === "refresh" && method === "POST") {
    refreshRequests++
    if (refreshUnavailable) return fail(503, "Session service unavailable")
    const session = refreshSessions.get(body.refreshToken)
    if (!session || session.revoked || session.refreshToken !== body.refreshToken) return fail(401, "Invalid refresh token")
    return send(200, issueTokens(session, 900_000))
  }
  if (resource === "auth" && id === "logout" && method === "POST") {
    const session = refreshSessions.get(body.refreshToken)
    if (session && !session.revoked) {
      session.revoked = true
      logoutRequests++
    }
    return send(204)
  }
  if (resource === "auth" && id === "me") return auth ? send(200, auth) : fail(401, "Unauthorized")
  const filterApplications = (items) =>
    items.filter(
      (item) =>
        (!url.searchParams.has("status") || item.status === url.searchParams.get("status")) &&
        (!url.searchParams.has("type") || item.type === url.searchParams.get("type")),
    )
  if (resource === "teams") {
    const memberRole = (team) => auth?.id === team.captainId ? "OWNER" : team.teamMembers.find(item => item.userId === auth?.id)?.role ?? null
    const manages = (team) => ["OWNER", "ADMIN"].includes(memberRole(team))
    const details = (team) => ({
      ...team, captain: users.find(user => user.id === team.captainId),
      myRole: memberRole(team), _count: { teamMembers: team.teamMembers.length },
    })
    const filteredTeams = (items) => items.filter((team) =>
      (!url.searchParams.has("recruitmentOpen") || String(team.recruitmentOpen) === url.searchParams.get("recruitmentOpen")) &&
      (!url.searchParams.has("skillId") || team.teamSkills.some(item => item.skill.id === Number(url.searchParams.get("skillId")))) &&
      (!url.searchParams.has("roleId") || team.openRoles.some(item => item.roleId === Number(url.searchParams.get("roleId")) && item.slots > 0)) &&
      (!url.searchParams.has("search") || team.name.toLowerCase().includes(url.searchParams.get("search").toLowerCase())))
    if (!id && method === "GET") return send(200, paginate(filteredTeams(teams).map(details)))
    const team = teams.find(team => team.id === Number(id))
    if (team && !sub && method === "GET") return send(200, details(team))
    if (!auth) return fail(401, "Требуется авторизация")
    if (id === "me" && method === "GET") {
      const mine = teams.filter(team => url.searchParams.get("membership") === "all" ? memberRole(team) : team.captainId === auth.id)
      return send(200, paginate(filteredTeams(mine).map(details)))
    }
    if (!id && method === "POST") {
      const created = makeTeam(Math.max(...teams.map(team => team.id)) + 1, body.name, auth.id, body.description ?? null)
      teams.unshift(created)
      return send(201, details(created))
    }
    if ((id === "applications" || (team && sub === "applications")) && method === "GET") {
      const items = filterApplications(teamApplications).filter((item) =>
        (!team || item.teamId === team.id) && (!url.searchParams.has("applicationId") || item.id === Number(url.searchParams.get("applicationId"))))
        .flatMap((item) => {
          const linked = teams.find(candidate => candidate.id === item.teamId)
          if (item.user.id !== auth.id && !manages(linked)) return []
          const incoming = item.type === "REQUEST" ? manages(linked) : item.user.id === auth.id
          const direction = incoming ? "incoming" : "outgoing"
          if (url.searchParams.has("direction") && direction !== url.searchParams.get("direction")) return []
          return [{
            ...item, team: { id: linked.id, name: linked.name, captainId: linked.captainId },
            direction, canDecide: incoming && item.status === "PENDING", canWithdraw: !incoming && item.status === "PENDING",
          }]
        })
      return send(200, paginate(items))
    }
    if (id === "applications") {
      const item = teamApplications.find(application => application.id === Number(sub))
      if (item?.status !== "PENDING") return fail(409, "Заявка уже обработана")
      const linked = teams.find(candidate => candidate.id === item.teamId)
      const incoming = item.type === "REQUEST" ? manages(linked) : item.user.id === auth.id
      if (method === "DELETE" && !incoming) item.status = "WITHDRAWN"
      else if (method === "PATCH" && incoming && arg === "accept") {
        item.status = "ACCEPTED"
        linked.teamMembers.push({ userId: item.user.id, role: "MEMBER", contribution: null, user: item.user })
      } else if (method === "PATCH" && incoming && arg === "decline") item.status = "DECLINED"
      else return fail(403, "Действие недоступно")
      notifications.filter(notification => notification.entityId === item.id && notification.type.startsWith("TEAM_"))
        .forEach(notification => { notification.isRead = true; notification.canDecideTeamApplication = false })
      return send(204)
    }
    if (!team) return fail(404, "Команда не найдена")
    if (sub === "applications" && method === "POST") {
      if (!team.recruitmentOpen || memberRole(team)) return fail(409, "Заявка недоступна")
      const item = {
        id: teamApplications.length + 100, teamId: team.id, status: "PENDING", type: "REQUEST",
        user: auth, sender: auth, role: roles.find(role => role.id === body.roleId), message: body.message, createdAt: now,
      }
      teamApplications.push(item)
      notifications.push({
        id: item.id, recipientId: team.captainId, entityId: item.id, type: "TEAM_REQUEST",
        text: team.name, isRead: false, canDecideTeamApplication: true, createdAt: now,
      })
      return send(201, item)
    }
    if (!manages(team)) return fail(403, "Действие доступно руководству команды")
    if (!sub && method === "PATCH") {
      if (body.name !== undefined) team.name = body.name
      if (body.description !== undefined) team.description = body.description
      return send(200, details(team))
    }
  }

  if (resource === "hackathons") {
    if (!id && method === "GET") return send(200, paginate([...hackathons].sort((a,b) => a.startDate.localeCompare(b.startDate))))
    if (!id && method === "POST") {
      if (!auth) return fail(401, "Unauthorized")
      if (auth.role !== "ADMIN") return fail(403, "Forbidden")
      const { name, description, location, organizerUrl, startDate, endDate, registrationDeadline } = body
      if (!name || !startDate || !endDate || !registrationDeadline || Date.parse(endDate) <= Date.parse(startDate) || Date.parse(registrationDeadline) > Date.parse(startDate)) return fail(400, "Некорректные даты")
      const item = { id: nextHackathonId++, name, description: description ?? null, location: location ?? null, organizerUrl: organizerUrl ?? null, startDate, endDate, registrationDeadline }
      hackathons.push(item)
      return send(201, item)
    }
    const item = hackathons.find(event => event.id === Number(id))
    if (!item) return fail(404, "Хакатон не найден")
    if (!sub && method === "GET") return send(200, item)
    if (sub === "cover" && (method === "PUT" || method === "DELETE")) {
      if (!auth) return fail(401, "Unauthorized")
      if (auth.role !== "ADMIN") return fail(403, "Forbidden")
      if (method === "PUT" && (!multipart || !rawBody.includes('name="cover"; filename=')))
        return fail(400, "Выберите изображение обложки")
      item.coverImageUrl = method === "PUT" ? `http://${req.headers.host}/media/test.png` : null
      return send(200, { coverImageUrl: item.coverImageUrl })
    }
    if (sub === "teams" && method === "PUT") {
      if (!auth) return fail(401, "Unauthorized")
      const team = teams.find(team => team.id === Number(arg))
      if (!team) return fail(404, "Команда не найдена")
      if (team.captainId !== auth.id) return fail(403, "Зарегистрировать команду может только её капитан")
      const key = `${item.id}:${team.id}`
      if (registrations.has(key)) return fail(409, "Вы уже записаны на этот хакатон")
      if (Date.parse(item.registrationDeadline) <= Date.now()) return fail(409, "Регистрация на хакатон закрыта")
      registrations.add(key)
      return send(204)
    }
  }
  if (resource === "notifications") {
    if (!auth) return fail(401, "Unauthorized")
    if (!id && method === "GET") return send(200, paginate(notifications.filter(item =>
      item.recipientId === auth.id && (!url.searchParams.has("isRead") || String(item.isRead) === url.searchParams.get("isRead")))))
    if (sub === "read" && method === "PATCH") {
      const item = notifications.find(item => item.id === Number(id) && item.recipientId === auth.id)
      if (!item) return fail(404, "Уведомление не найдено")
      item.isRead = true
      return send(204)
    }
  }
  if (resource === "users" && id === "me" && sub === "projects" && method === "GET") {
    return auth ? send(200, paginate(projects.filter(project => !project.portfolioOnly && (project.authorId === auth.id || project.projectMembers.some(member => member.userId === auth.id))))) : fail(401, "Unauthorized")
  }
  const projectView = (project) => ({
    id: project.id,
    name: project.name,
    status: project.status,
    logoUrl: project.logoUrl,
    authorId: project.authorId,
  })
  if (resource === "users" && id === "me" && sub === "applications")
    return auth
      ? send(200, filterApplications(applications.filter((item) => item.userId === auth.id)))
      : fail(401, "Unauthorized")
  if (resource === "users" && id === "me" && sub === "skills") {
    if (!auth) return fail(401, "Unauthorized")
    const skill = skills.find((item) => item.id === Number(arg))
    if (!skill) return fail(404, "Навык не найден")
    const key = `${auth.id}:${skill.id}`
    if (method === "PUT") {
      const item = { userId: auth.id, skillId: skill.id, skill, skillLevel: body.skillLevel ?? "BEGINNER" }
      userSkills.set(key, item)
      return send(200, item)
    }
    if (method === "DELETE") return userSkills.delete(key) ? send(204) : fail(404, "Навык не найден в профиле")
  }
  if (resource === "users" && id === "me" && sub === "socials") {
    if (!auth) return fail(401, "Unauthorized")
    const key = `${auth.id}:${arg}`
    if (method === "PUT") {
      const item = { userId: auth.id, platform: arg, url: body.url }
      userSocialLinks.set(key, item)
      return send(200, item)
    }
    if (method === "DELETE") return userSocialLinks.delete(key) ? send(204) : fail(404, "Ссылка не найдена")
  }
  if (resource === "users") {
    if (!id && method === "GET") {
      const search = (url.searchParams.get("search") ?? "").trim().replace(/^@/, "").toLowerCase()
      return send(200, paginate(users
        .filter((user) => [user.name, user.username].some((value) => value.toLowerCase().includes(search)))
        .map(({ id, name, username, avatarUrl, bio }) => ({
          id, name, username, avatarUrl, bio, location: null, userSkills: [],
        }))))
    }
    const user = users.find((user) => user.username === id)
    if (!user) return fail(404, "User not found")
    if (sub === "posts" && method === "GET") {
      const byAuthor = posts.filter(post => post.authorId === user.id)
        .sort((a, b) => b.createdAt.localeCompare(a.createdAt) || b.id - a.id)
        .map(post => ({ ...post, community: communities.find(community => community.id === post.communityId) }))
      return send(200, paginate(byAuthor))
    }
    return send(200, profile(user))
  }
  const ideaView = (idea) => {
    const linked = projects.filter((project) => project.ideaId === idea.id)
      .sort((a, b) => Number(b.authorId === idea.authorId) - Number(a.authorId === idea.authorId) || b.id - a.id)
    return { ...idea, project: linked.find((project) => project.id === idea.projectId) ?? null,
      projects: linked, _count: { projects: linked.length } }
  }
  const communityView = ({ members, ...community }) => ({ ...community, creator: users.find((user) => user.id === community.creatorId), membersCount: members.size })
  const contentView = (item) => ({ ...item, author: users.find(user => user.id === item.authorId) })
  function deletePost(post) {
    posts.splice(posts.indexOf(post), 1)
    for (let i = comments.length - 1; i >= 0; i--) if (comments[i].postId === post.id) comments.splice(i, 1)
  }
  if (resource === "admin" && id === "communities" && method === "DELETE") {
    if (!auth || auth.role !== "ADMIN") return fail(403, "Forbidden")
    const post = posts.find(item => item.communityId === Number(segments[3]) && item.id === Number(segments[5]))
    if (!post) return fail(404, "Пост не найден")
    if (segments[6] === "comments") {
      const comment = comments.find(item => item.id === Number(segments[7]) && item.postId === post.id)
      if (!comment) return fail(404, "Комментарий не найден")
      comments.splice(comments.indexOf(comment), 1)
    } else deletePost(post)
    return send(204)
  }
  if (resource === "ideas" && !id && method === "GET")
    return send(200, paginate(ideas.map(ideaView)))
  if (resource === "ideas" && !id && method === "POST") {
    if (!auth) return fail(401, "Unauthorized")
    const idea = { id: nextIdeaId++, name: body.name, description: body.description ?? null, authorId: auth.id, author: auth, projectId: null, createdAt: now }
    ideas.unshift(idea)
    return send(201, ideaView(idea))
  }
  if (resource === "ideas" && id) {
    const idea = ideas.find((item) => item.id === Number(id))
    if (!idea) return fail(404, "Idea not found")
    if (method === "GET") return send(200, ideaView(idea))
    if (!sub && method === "PATCH") {
      if (auth?.id !== idea.authorId) return fail(403, "Forbidden")
      Object.assign(idea, { name: body.name, description: body.description })
      return send(200, ideaView(idea))
    }
    if (!sub && method === "DELETE") {
      if (auth?.id !== idea.authorId) return fail(403, "Forbidden")
      ideas.splice(ideas.indexOf(idea), 1)
      return send(204)
    }
    if (sub === "project" && method === "POST") {
      if (!auth) return fail(401, "Unauthorized")
      if (projects.some(project => project.ideaId === idea.id && project.authorId === auth.id)) return fail(409, "У вас уже есть проект по этой идее")
      const project = addProject(auth.id, {
        name: idea.name,
        description: idea.description,
        roleId: body.roleId,
      })
      project.ideaId = idea.id
      if (auth.id === idea.authorId) idea.projectId = project.id
      return send(201, project)
    }
  }
  if (resource === "communities" && !id && method === "GET") {
    const search = url.searchParams.get("search")?.toLowerCase() ?? ""
    return send(200, paginate(communities.filter((community) => community.name.toLowerCase().includes(search)).map(communityView)))
  }
  if (resource === "communities" && !id && method === "POST") {
    if (!auth) return fail(401, "Unauthorized")
    if (communities.some((community) => community.name === body.name)) return fail(409, "Сообщество с таким названием уже существует")
    const community = { id: nextCommunityId++, name: body.name, description: body.description ?? null, creatorId: auth.id, createdAt: now, members: new Set([auth.id]) }
    communities.unshift(community)
    const { members, ...record } = community
    return send(201, { ...record, communityMembers: [...members].map((id) => ({ userId: id, communityId: community.id, role: "MODERATOR", user: auth })) })
  }
  if (resource === "communities" && id) {
    const community = communities.find((item) => item.id === Number(id))
    if (!community) return fail(404, "Сообщество не найден")
    if (!sub && method === "GET") return send(200, communityView(community))
    if (sub === "posts") {
      if (!arg && method === "GET") return send(200, paginate(posts.filter(post => post.communityId === community.id).map(contentView)))
      if (!arg && method === "POST") {
        if (!auth) return fail(401, "Unauthorized")
        if (!community.members.has(auth.id)) return fail(403, "Публиковать посты могут только участники сообщества")
        if (!body.text?.trim()) return fail(400, "Укажите текст")
        const post = { id: nextPostId++, communityId: community.id, authorId: auth.id, title: body.title ?? null, text: body.text, imageUrl: null, createdAt: new Date().toISOString() }
        posts.unshift(post)
        return send(201, contentView(post))
      }
      const post = posts.find(item => item.communityId === community.id && item.id === Number(arg))
      if (!post) return fail(404, "Пост не найден")
      if (segments[5] === "comments" && method === "GET") return send(200, paginate(comments.filter(item => item.postId === post.id).map(contentView)))
      if (!auth) return fail(401, "Unauthorized")
      if (segments[5] === "comments" && method === "POST") {
        if (!community.members.has(auth.id)) return fail(403, "Комментировать могут только участники сообщества")
        if (!body.text?.trim()) return fail(400, "Укажите текст")
        const comment = { id: nextCommentId++, postId: post.id, authorId: auth.id, text: body.text, createdAt: new Date().toISOString() }
        comments.push(comment)
        return send(201, contentView(comment))
      }
      if (method === "DELETE") {
        if (segments[5] === "comments") {
          const comment = comments.find(item => item.postId === post.id && item.id === Number(segments[6]))
          if (!comment) return fail(404, "Комментарий не найден")
          if (comment.authorId !== auth.id && community.creatorId !== auth.id) return fail(403, "Forbidden")
          comments.splice(comments.indexOf(comment), 1)
        } else {
          if (post.authorId !== auth.id && community.creatorId !== auth.id) return fail(403, "Forbidden")
          deletePost(post)
        }
        return send(204)
      }
    }
    if (!auth) return fail(401, "Unauthorized")
    if (sub === "members" && arg === "me") {
      if (method === "PUT") { community.members.add(auth.id); return send(204) }
      if (method === "DELETE") {
        if (auth.id === community.creatorId) return fail(409, "Создатель не может выйти из сообщества")
        if (!community.members.delete(auth.id)) return fail(404, "Вы не участник сообщества")
        return send(204)
      }
    }
    if (auth.id !== community.creatorId) return fail(403, "Forbidden")
    if (!sub && method === "PATCH") {
      if (communities.some((item) => item.id !== community.id && item.name === body.name)) return fail(409, "Сообщество с таким названием уже существует")
      Object.assign(community, { name: body.name, description: body.description })
      return send(200, communityView(community))
    }
    if (!sub && method === "DELETE") { communities.splice(communities.indexOf(community), 1); return send(204) }
  }
  if (resource === "projects" && !id && method === "GET") {
    const items = projects.filter(project => !project.portfolioOnly).filter(
      (project) =>
        (!url.searchParams.has("search") ||
          project.name.toLowerCase().includes(url.searchParams.get("search").toLowerCase())) &&
        (!url.searchParams.has("status") || project.status === url.searchParams.get("status")) &&
        (!url.searchParams.has("skillId") ||
          project.projectSkills.some(
            (skill) => skill.skillId === Number(url.searchParams.get("skillId")),
          )) &&
        (!url.searchParams.has("roleId") ||
          project.projectOpenRoles.some(
            (role) => role.roleId === Number(url.searchParams.get("roleId")) && role.slots > 0,
          )),
    )
    const page = Number(url.searchParams.get("page") || 1),
      limit = Number(url.searchParams.get("limit") || 10)
    return send(200, {
      items: items.slice((page - 1) * limit, page * limit),
      page,
      limit,
      total: items.length,
    })
  }
  if (resource === "projects" && !id && method === "POST") {
    const allowed = [
      "name",
      "roleId",
      "description",
      "slogan",
      "projectUrl",
      "videoUrl",
      "partners",
      "portfolioOnly",
    ]
    if (Object.keys(body).some((key) => !allowed.includes(key)))
      return fail(400, "Unsupported create field")
    return auth ? send(201, addProject(auth.id, body)) : fail(401, "Unauthorized")
  }
  if (resource === "projects" && id) {
    const project = projects.find((item) => item.id === Number(id))
    if (!project) return fail(404, "Проект не найден")
    if (!sub && method === "GET") {
      const idea = ideas.find(item => item.id === project.ideaId)
      return send(200, { ...project, idea: idea ?? null })
    }
    if (!auth) return fail(401, "Unauthorized")
    const owner = project.authorId === auth.id
    if (sub === "portfolio" && method === "PATCH") {
      if (!owner || typeof body.portfolioOnly !== "boolean") return fail(400, "Invalid placement")
      project.portfolioOnly = body.portfolioOnly
      return send(200, { portfolioOnly: project.portfolioOnly })
    }
    if (!sub && method === "PATCH") {
      if (!owner && auth.role !== "ADMIN") return fail(403, "Forbidden")
      const allowed = [
        "name",
        "status",
        "description",
        "slogan",
        "projectUrl",
        "videoUrl",
        "partners",
      ]
      if (Object.keys(body).some((key) => !allowed.includes(key)))
        return fail(400, "Unsupported update field")
      Object.assign(project, body)
      return send(200, project)
    }
    if (!sub && method === "DELETE") {
      if (!owner && auth.role !== "ADMIN") return fail(403, "Forbidden")
      projects.splice(projects.indexOf(project), 1)
      for (const idea of ideas) if (idea.projectId === project.id) idea.projectId = null
      return send(204)
    }
    if (sub === "skills" && owner) {
      project.projectSkills = project.projectSkills.filter((item) => item.skillId !== Number(arg))
      if (method === "DELETE") return send(204)
      const result = {
        projectId: project.id,
        skillId: Number(arg),
        skillLevel: body.skillLevel,
        skill: skills.find((skill) => skill.id === Number(arg)),
      }
      project.projectSkills.push(result)
      return send(200, result)
    }
    if (sub === "roles" && owner) {
      project.projectOpenRoles = project.projectOpenRoles.filter(
        (item) => item.roleId !== Number(arg),
      )
      if (method === "DELETE") return send(204)
      const result = {
        projectId: project.id,
        roleId: Number(arg),
        slots: body.slots,
        role: roles.find((role) => role.id === Number(arg)),
      }
      project.projectOpenRoles.push(result)
      return send(200, result)
    }
    if (sub === "members") {
      const userId = arg === "me" ? auth.id : Number(arg)
      const person = project.projectMembers.find((item) => item.userId === userId)
      if (!person || (arg !== "me" && !owner)) return fail(403, "Forbidden")
      if (method === "DELETE") {
        project.projectMembers = project.projectMembers.filter((item) => item.userId !== userId)
        return send(204)
      }
      if (arg === "me") person.contribution = body.contribution
      else {
        person.roleId = body.roleId
        person.role = roles.find((role) => role.id === body.roleId)
      }
      return send(200, person)
    }
    if (sub === "applications" && method === "GET")
      return owner
        ? send(
            200,
            filterApplications(applications.filter((item) => item.projectId === project.id)),
          )
        : fail(403, "Forbidden")
    if (["applications", "invitations"].includes(sub) && method === "POST") {
      if (sub === "invitations" && !owner) return fail(403, "Forbidden")
      const userId = sub === "applications" ? auth.id : body.userId
      const result = {
        id: nextApplicationId++,
        userId,
        projectId: project.id,
        roleId: body.roleId,
        type: sub === "applications" ? "REQUEST" : "INVITATION",
        status: "PENDING",
        message: body.message,
        createdAt: now,
        project: projectView(project),
        user: users.find((user) => user.id === userId),
        role: roles.find((role) => role.id === body.roleId),
      }
      applications.push(result)
      return send(201, result)
    }
    return fail(403, "Forbidden")
  }
  if (resource === "applications" && auth) {
    const item = applications.find((item) => item.id === Number(id))
    if (!item) return fail(404, "Application not found")
    const project = projects.find((p) => p.id === item.projectId)
    if (method === "DELETE") {
      applications.splice(applications.indexOf(item), 1)
      return send(204)
    }
    if (sub === "accept") {
      item.status = "ACCEPTED"
      project.projectMembers.push(member(project.id, item.userId, item.roleId))
      project.projectOpenRoles.find((role) => role.roleId === item.roleId).slots--
    }
    if (sub === "decline") item.status = "DECLINED"
    return send(200, item)
  }
  return fail(404, "Route not found")
})
function profile(user) {
  return {
    ...user,
    location: { id: 1, name: "Санкт-Петербург" },
    userSkills: [...userSkills.values()].filter((item) => item.userId === user.id),
    socialLinks: [...userSocialLinks.values()].filter((item) => item.userId === user.id),
    projectMembers: projects.flatMap((project) =>
      project.projectMembers
        .filter((member) => member.userId === user.id)
        .map((member) => ({ ...member, project: { ...project, projectMembers: undefined } })),
    ),
  }
}
server.listen(Number(process.env.MOCK_API_PORT || 3108), "127.0.0.1")
