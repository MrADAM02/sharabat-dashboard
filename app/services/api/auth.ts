import type { SessionDto } from '#shared/types/dto/access'
import type { RoleId } from '#shared/types/enums'
import { apiFetch } from './client'

export const authApi = {
  session: (signal?: AbortSignal) => apiFetch<SessionDto>('/auth/session', { signal }),
  demoLogin: (roleId: RoleId) => apiFetch<SessionDto>('/auth/demo-login', { method: 'POST', body: { roleId } }),
  logout: () => apiFetch<null>('/auth/logout', { method: 'POST' }),
}
