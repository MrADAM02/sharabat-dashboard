import type { PermissionGroupDto, RoleDto, UserDto } from '#shared/types/dto/access'
import { apiFetch } from './client'

export const accessApi = {
  users: (signal?: AbortSignal) => apiFetch<UserDto[]>('/users', { signal }),
  roles: (signal?: AbortSignal) => apiFetch<RoleDto[]>('/roles', { signal }),
  permissions: (signal?: AbortSignal) => apiFetch<PermissionGroupDto[]>('/permissions', { signal }),
}
