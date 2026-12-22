import type { Component } from 'vue'
import type { Permission } from '#shared/types/dto/access'
import {
  ChartPieIcon,
  LayoutDashboardIcon,
  PackageIcon,
  SettingsIcon,
  ShieldCheckIcon,
  ShoppingBagIcon,
  UsersIcon,
} from '@lucide/vue'

export interface NavItem {
  to: string
  labelKey: string
  icon: Component
  /** Required permission: the sidebar hides the item without it (the page's meta says the same). */
  permission?: Permission
}

export interface NavSection {
  labelKey: string
  items: NavItem[]
}

export const navSections: NavSection[] = [
  {
    labelKey: 'nav.sections.store',
    items: [
      { to: '/', labelKey: 'nav.overview', icon: LayoutDashboardIcon, permission: 'dashboard.view' },
      { to: '/orders', labelKey: 'nav.orders', icon: ShoppingBagIcon, permission: 'orders.read' },
      { to: '/products', labelKey: 'nav.products', icon: PackageIcon, permission: 'products.read' },
      { to: '/customers', labelKey: 'nav.customers', icon: UsersIcon, permission: 'customers.read' },
    ],
  },
  {
    labelKey: 'nav.sections.insights',
    items: [
      { to: '/analytics', labelKey: 'nav.analytics', icon: ChartPieIcon, permission: 'analytics.view' },
    ],
  },
  {
    labelKey: 'nav.sections.admin',
    items: [
      { to: '/users', labelKey: 'nav.users', icon: ShieldCheckIcon, permission: 'users.read' },
      { to: '/settings', labelKey: 'nav.settings', icon: SettingsIcon },
    ],
  },
]
