const project = (id: number) => `/api/projects/${id}`
const idea = (id: number) => `/api/ideas/${id}`
const community = (id: number) => `/api/communities/${id}`
const application = (id: number) => `/api/applications/${id}`
const post = (communityId: number, postId: number) => `${community(communityId)}/posts/${postId}`
const team = (id: number) => `/api/teams/${id}`
const teamApplication = (id: number) => `/api/teams/applications/${id}`
const hackathon = (id: number) => `/api/hackathons/${id}`

/** Routes implemented by the current backend. */
export const apiEndpoints = {
  health: "/api/health",
  skills: "/api/skills",
  roles: "/api/roles",
  locations: "/api/locations",
  auth: {
    register: "/api/auth/register",
    login: "/api/auth/login",
    verifyEmail: "/api/auth/verify-email",
    resendVerification: "/api/auth/resend-verification",
    oauth: "/api/auth/oauth",
    refresh: "/api/auth/refresh",
    logout: "/api/auth/logout",
    me: "/api/auth/me",
  },
  users: {
    list: "/api/users",
    detail: (username: string) => `/api/users/${encodeURIComponent(username)}`,
    posts: (username: string) => `/api/users/${encodeURIComponent(username)}/posts`,
    updateMe: "/api/users/me",
    avatar: "/api/users/me/avatar",
    skill: (skillId: number) => `/api/users/me/skills/${skillId}`,
    social: (platform: string) => `/api/users/me/socials/${encodeURIComponent(platform)}`,
    projects: "/api/users/me/projects",
  },
  projects: {
    logo: (id: number) => `${project(id)}/logo`,
    covers: (id: number) => `${project(id)}/covers`,
    portfolio: (id: number) => `${project(id)}/portfolio`,
    list: "/api/projects",
    detail: project,
    skill: (id: number, skillId: number) => `${project(id)}/skills/${skillId}`,
    role: (id: number, roleId: number) => `${project(id)}/roles/${roleId}`,
    member: (id: number, userId: number | "me") => `${project(id)}/members/${userId}`,
    applications: (id: number) => `${project(id)}/applications`,
    invitations: (id: number) => `${project(id)}/invitations`,
  },
  applications: {
    mine: "/api/users/me/applications",
    accept: (id: number) => `${application(id)}/accept`,
    decline: (id: number) => `${application(id)}/decline`,
    withdraw: application,
  },
  ideas: {
    list: "/api/ideas",
    detail: idea,
    convert: (id: number) => `${idea(id)}/project`,
  },
  communities: {
    list: "/api/communities",
    detail: community,
    membership: (id: number) => `${community(id)}/members/me`,
    posts: (id: number) => `${community(id)}/posts`,
    post,
    comments: (id: number, postId: number) => `${post(id, postId)}/comments`,
    comment: (id: number, postId: number, commentId: number) =>
      `${post(id, postId)}/comments/${commentId}`,
  },
  teams: {
    inviteOptions: (userId: number) => `/api/teams/invite-options/${userId}`,
    list: "/api/teams",
    mine: "/api/teams/me",
    create: "/api/teams",
    detail: team,
    member: (id: number, userId: number | "me") => `${team(id)}/members/${userId}`,
    skill: (id: number, skillId: number) => `${team(id)}/skills/${skillId}`,
    role: (id: number, roleId: number) => `${team(id)}/roles/${roleId}`,
    project: (id: number, projectId: number) => `${team(id)}/projects/${projectId}`,
    applications: (id?: number) => id ? `${team(id)}/applications` : "/api/teams/applications",
    invitations: (id: number) => `${team(id)}/invitations`,
    application: teamApplication,
    decision: (id: number, action: "accept" | "decline") => `${teamApplication(id)}/${action}`,
    candidates: (id: number) => `${team(id)}/candidates`,
  },
  hackathons: {
    cover: (id: number) => `${hackathon(id)}/cover`,
    list: "/api/hackathons",
    detail: hackathon,
    register: (id: number, teamId: number) => `${hackathon(id)}/teams/${teamId}`,
  },
  notifications: {
    list: "/api/notifications",
    read: (id: number) => `/api/notifications/${id}/read`,
  },
  admin: {
    post: (id: number, postId: number) => `/api/admin/communities/${id}/posts/${postId}`,
    comment: (id: number, postId: number, commentId: number) =>
      `/api/admin/communities/${id}/posts/${postId}/comments/${commentId}`,
  },
} as const
