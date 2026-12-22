// GET /api/permissions → PermissionGroupDto[]
import type { PermissionGroupDto } from '#shared/types/dto/access'

export default defineEventHandler((event): PermissionGroupDto[] => {
  requirePermission(event, 'users.read')
  return permissionGroups()
})
