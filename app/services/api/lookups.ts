import type { LookupsDto } from '#shared/types/dto/lookups'
import { apiFetch } from './client'

export const lookupsApi = {
  get: (signal?: AbortSignal) => apiFetch<LookupsDto>('/lookups', { signal }),
}
