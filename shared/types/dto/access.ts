import type { RoleId } from '../enums'

/** Every permission in the app. Code checks permissions, never roles (see CLAUDE.md). */
export type Permission =
  | 'dashboard.view' | 'orders.read' | 'orders.export' | 'orders.update'
  | 'products.read' | 'products.write' | 'inventory.read' | 'inventory.adjust'
  | 'customers.read' | 'customers.pii' | 'analytics.view' | 'marketing.view'
  | 'finance.view' | 'users.read' | 'users.manage' | 'settings.manage'

export interface UserDto {
  id: string
  name: string
  email: string
  roleId: RoleId
  avatarUrl: string | null
  status: 'active' | 'invited' | 'disabled'
  lastActiveAt: string
}
