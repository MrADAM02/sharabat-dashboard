// POST /api/auth/demo-login { roleId } → SessionDto, and remembers the role in a cookie.
import type { SessionDto } from '#shared/types/dto/access'
import { isOneOf, ROLE_IDS } from '#shared/utils/enum-values'

export default defineEventHandler(async (event): Promise<SessionDto> => {
  const body = await readBody<{ roleId?: unknown }>(event).catch(() => undefined)
  const roleId = body?.roleId
  if (!isOneOf(ROLE_IDS, roleId)) {
    throw validationProblem({ roleId: [`'roleId' must be one of: ${ROLE_IDS.join(', ')}.`] })
  }
  setCookie(event, ROLE_COOKIE, roleId, { path: '/', sameSite: 'lax', maxAge: 60 * 60 * 24 * 30 })
  return toSessionDto(sessionFor(roleId))
})
