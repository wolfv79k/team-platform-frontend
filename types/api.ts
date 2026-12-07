import type { ApplicationStatus, ApplicationType, ProjectStatus, SkillLevel } from "./enums"
import type {
  Community,
  CommunityMember,
  Idea,
  Project,
  ProjectApplication,
  ProjectMember,
  ProjectOpenRole,
  ProjectSkill,
  Role,
  Skill,
  User,
  Post,
  Comment,
  Notification,
  Team,
  Hackathon,
} from "./models"

export interface PageParams {
  page?: number
  limit?: number
}
export interface PageResponse<T> {
  items: T[]
  total: number
  page: number
  limit: number
}

/** Public relations are deliberately not typed as the private account response. */
export type PublicUser = Pick<
  User,
  | "id"
  | "username"
  | "name"
  | "avatarUrl"
  | "bio"
  | "createdAt"
  | "role"
  | "locationId"
  | "websiteUrl"
  | "resumeUrl"
>
export type ProjectSkillView = ProjectSkill & { skill: Skill }
export type ProjectRoleView = ProjectOpenRole & { role: Role }
export type ProjectMemberView = Omit<ProjectMember, "user"> & { user: PublicUser; role: Role }
export type ProjectRecord = Omit<
  Project,
  | "author"
  | "projectMembers"
  | "projectSkills"
  | "projectOpenRoles"
  | "projectApplications"
  | "idea"
>
export type ProjectListItem = ProjectRecord & {
  author: PublicUser
  projectSkills: ProjectSkillView[]
  projectOpenRoles: ProjectRoleView[]
}
export type CreatedProject = ProjectRecord & { projectMembers: ProjectMemberView[] }
export type ProjectDetail = ProjectListItem & {
  projectMembers: ProjectMemberView[]
  idea?: Pick<Idea, "id" | "name" | "authorId" | "projectId" | "description" | "createdAt"> | null
}
export type ProjectApplicationView = Omit<ProjectApplication, "project" | "user" | "role"> & {
  project: Pick<Project, "id" | "name" | "status" | "logoUrl" | "authorId">
  user: PublicUser
  role: Role
}
export type IdeaProjectView = Pick<Project, "id" | "name" | "authorId" | "status"> & {
  author?: Pick<PublicUser, "id" | "name" | "username">
}
export type IdeaView = Omit<Idea, "author" | "project"> & {
  author: PublicUser
  project: ProjectRecord | null
  projects?: IdeaProjectView[]
  _count?: { projects: number }
}
type CommunityRecord = Omit<Community, "creator" | "communityMembers" | "posts">
export type CommunityView = CommunityRecord & { creator: PublicUser; membersCount: number }
export type CreatedCommunity = CommunityRecord & {
  communityMembers: (Omit<CommunityMember, "user" | "community"> & { user: PublicUser })[]
}
export interface ProjectFilters extends PageParams {
  status?: ProjectStatus
  skillId?: number
  roleId?: number
  search?: string
}
export interface ProjectFields {
  name: string
  description?: string
  slogan?: string
  projectUrl?: string
  videoUrl?: string
  partners?: string[]
}
export interface CreateProjectInput extends ProjectFields {
  roleId: number
  portfolioOnly?: boolean
}
export type UpdateProjectInput = Partial<ProjectFields> & { status?: ProjectStatus }
export type SetSkillInput = { skillLevel: SkillLevel }
export type SetRoleInput = { slots: number }

export type CommunityPostView = Omit<Post, "author" | "community" | "comments"> & {
  author: PublicUser
}
export type PostCommentView = Omit<Comment, "author" | "post"> & { author: PublicUser }
export type ProfilePost = Pick<Post, "id" | "title" | "text" | "imageUrl" | "createdAt"> & {
  community: Pick<Community, "id" | "name">
}
export type CreatePostInput = { text: string; title?: string }
export type TeamUser = Pick<PublicUser, "id" | "username" | "name" | "avatarUrl">
export type TeamMemberRole = "OWNER" | "ADMIN" | "MEMBER"
export type TeamSummary = Pick<Team, "id" | "name" | "description" | "captainId" | "createdAt">
export type PeopleFilters = PageParams & { search?: string; skillId?: number }
export type PublicProfileListItem = TeamUser & {
  bio: string | null
  location: { name: string } | null
  userSkills: { skill: Skill }[]
}
export type TeamInviteOption = { id: number; name: string; openRoles: TeamPosition[] }
export type TeamPosition = { roleId: number; role: Role; slots: number; description: string | null }
export type TeamListItem = TeamSummary & {
  recruitmentOpen: boolean
  captain: TeamUser
  teamSkills: { skillLevel: SkillLevel; skill: Skill }[]
  openRoles: TeamPosition[]
  myRole: TeamMemberRole | null
  _count: { teamMembers: number }
}
export type TeamDetail = TeamListItem & {
  teamMembers: {
    userId: number
    contribution: string | null
    role: Exclude<TeamMemberRole, "OWNER">
    user: TeamUser
  }[]
  projects: Pick<Project, "id" | "name">[]
}
export type TeamInput = { name: string; description?: string | null; recruitmentOpen?: boolean }
export type TeamFilters = PageParams & {
  search?: string
  skillId?: number
  roleId?: number
  recruitmentOpen?: boolean
}
export type TeamApplicationStatus = ApplicationStatus | "WITHDRAWN"
export type TeamApplicationDirection = "incoming" | "outgoing"
export type TeamApplicationAction = "accept" | "decline" | "withdraw"
export type TeamApplicationFilters = PageParams & {
  applicationId?: number
  type?: ApplicationType
  status?: TeamApplicationStatus
  direction?: TeamApplicationDirection
}
export type TeamApplicationView = {
  id: number
  type: ApplicationType
  status: TeamApplicationStatus
  createdAt: string
  message: string | null
  team: Pick<TeamSummary, "id" | "name" | "captainId">
  role: Role | null
  user: TeamUser
  sender: TeamUser | null
  direction: TeamApplicationDirection
  canDecide: boolean
  canWithdraw: boolean
}
export type TeamApplicationInput = { roleId?: number; userId?: number; message?: string }

export type HackathonView = Omit<Hackathon, "hackathonTeams">
export type CreateHackathonInput = Pick<
  Hackathon,
  "name" | "startDate" | "endDate" | "registrationDeadline"
> & {
  description?: string
  location?: string
  organizerUrl?: string
}
export type NotificationView = Omit<Notification, "recipient"> & { projectId: number | null; canDecideTeamApplication?: boolean }
