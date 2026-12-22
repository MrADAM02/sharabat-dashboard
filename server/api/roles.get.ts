// GET /api/roles → RoleDto[]
import type { RoleDto } from '#shared/types/dto/access'

export default defineEventHandler((event): RoleDto[] => {
  requirePermission(event, 'users.read')
  return roles()
})
