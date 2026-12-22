import type { LookupsDto } from '#shared/types/dto/lookups'

export default defineEventHandler((): LookupsDto => db.lookups)
