// GET /api/users → UserDto[] (staff; their e-mails are not customer PII)
import type { UserDto } from '#shared/types/dto/access'

export default defineEventHandler((event): UserDto[] => {
  requirePermission(event, 'users.read')
  return db.users
})
