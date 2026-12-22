// The ONLY role → permission map. Code checks permissions, never roles (see CLAUDE.md).
import type { Permission } from '../types/dto/access'
import type { RoleId } from '../types/enums'

export const ALL_PERMISSIONS: readonly Permission[] = [
  'dashboard.view', 'orders.read', 'orders.export', 'orders.update',
  'products.read', 'products.write', 'inventory.read', 'inventory.adjust',
  'customers.read', 'customers.pii', 'analytics.view', 'marketing.view',
  'finance.view', 'users.read', 'users.manage', 'settings.manage',
]

const BASE: Permission[] = ['dashboard.view', 'orders.read', 'products.read', 'customers.read']

export const ROLE_PERMISSIONS: Readonly<Record<RoleId, readonly Permission[]>> = {
  admin: ALL_PERMISSIONS,
  storeManager: [
    ...BASE, 'orders.export', 'orders.update', 'products.write', 'inventory.read', 'inventory.adjust',
    'analytics.view', 'finance.view', 'users.read',
  ],
  marketing: [...BASE, 'orders.export', 'analytics.view', 'marketing.view'],
  support: [...BASE, 'orders.update', 'inventory.read', 'customers.pii'],
}

export function permissionsFor(roleId: RoleId): Permission[] {
  return [...ROLE_PERMISSIONS[roleId]]
}
