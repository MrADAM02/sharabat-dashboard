// Demo session: the role comes from the X-Demo-Role header (sent by app/services/api/client.ts) or the
// sharabat_role cookie (set by POST /api/auth/demo-login). The future .NET API uses real auth instead.
import type { H3Event } from 'h3'
import type { Permission, SessionDto, UserDto } from '#shared/types/dto/access'
import type { RoleId } from '#shared/types/enums'
import { isOneOf, ROLE_IDS } from '#shared/utils/enum-values'
import { permissionsFor } from '#shared/utils/permissions'
import { db } from './db'

export const ROLE_COOKIE = 'sharabat_role'

export interface DemoSession extends SessionDto {
  roleId: RoleId
}

declare module 'h3' {
  interface H3EventContext {
    session?: DemoSession
  }
}

/** The persona user of a role: the first demo user with that role. */
export function personaFor(roleId: RoleId): UserDto {
  return db.users.find(u => u.roleId === roleId) ?? db.users[0]!
}

export function sessionFor(roleId: RoleId): DemoSession {
  return { roleId, user: personaFor(roleId), permissions: permissionsFor(roleId) }
}

/** undefined = no role given; null = an invalid role was given. */
export function roleFromRequest(event: H3Event): RoleId | undefined | null {
  const raw = getHeader(event, 'x-demo-role') ?? getCookie(event, ROLE_COOKIE)
  if (raw === undefined || raw === '') return undefined
  return isOneOf(ROLE_IDS, raw) ? raw : null
}

/** The request's session; 401 without one (the auth middleware already refuses most such requests). */
export function getDemoSession(event: H3Event): DemoSession {
  if (!event.context.session) throw problem(401, 'Sign in first (POST /api/auth/demo-login).')
  return event.context.session
}

/** Throws 403 ProblemDetails unless the session has the permission. Every route calls this. */
export function requirePermission(event: H3Event, permission: Permission): DemoSession {
  const session = getDemoSession(event)
  if (!session.permissions.includes(permission)) {
    throw problem(403, `This action needs the '${permission}' permission.`)
  }
  return session
}

export function toSessionDto(session: DemoSession): SessionDto {
  return { user: session.user, permissions: session.permissions }
}
