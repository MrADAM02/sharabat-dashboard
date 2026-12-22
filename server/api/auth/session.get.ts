import type { SessionDto } from '#shared/types/dto/access'

export default defineEventHandler((event): SessionDto => toSessionDto(getDemoSession(event)))
