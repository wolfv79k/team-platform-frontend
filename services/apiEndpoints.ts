const project = (id: number) => `/api/projects/${id}`
const idea = (id: number) => `/api/ideas/${id}`
const community = (id: number) => `/api/communities/${id}`
const application = (id: number) => `/api/applications/${id}`
const post = (communityId: number, postId: number) => `${community(communityId)}/posts/${postId}`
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
    detail: (username: string) => `/api/users/${encodeURIComponent(username)}`,
    updateMe: "/api/users/me",
    avatar: "/api/users/me/avatar",
    skill: (skillId: number) => `/api/users/me/skills/${skillId}`,
    social: (platform: string) => `/api/users/me/socials/${encodeURIComponent(platform)}`,
    projects: "/api/users/me/projects",
  },
  projects: {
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
    mine: "/api/teams/me",
    create: "/api/teams",
    detail: (id: number) => `/api/teams/${id}`,
  },
  hackathons: {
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
