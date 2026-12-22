// Roles and permission groups as reference data (GET /api/roles, /api/permissions). The role →
// permission map itself lives only in shared/utils/permissions.ts.
import type { Permission, PermissionGroupDto, RoleDto } from '#shared/types/dto/access'
import type { LocalizedText } from '#shared/types/common'
import { ROLE_IDS } from '#shared/utils/enum-values'
import { ROLE_PERMISSIONS } from '#shared/utils/permissions'
import type { RoleId } from '#shared/types/enums'

const ROLE_TEXT: Record<RoleId, { name: LocalizedText, description: LocalizedText }> = {
  admin: {
    name: { ar: 'مدير النظام', en: 'Admin' },
    description: { ar: 'وصول كامل، بما فيه المستخدمون والإعدادات.', en: 'Full access, including users and settings.' },
  },
  storeManager: {
    name: { ar: 'مدير المتجر', en: 'Store Manager' },
    description: { ar: 'الطلبات والمنتجات والمخزون والأرقام المالية.', en: 'Orders, products, inventory and financials.' },
  },
  marketing: {
    name: { ar: 'التسويق', en: 'Marketing' },
    description: { ar: 'التحليلات والحملات والكوبونات، دون التكاليف والهوامش.', en: 'Analytics, campaigns and coupons; no costs or margins.' },
  },
  support: {
    name: { ar: 'خدمة العملاء', en: 'Support' },
    description: { ar: 'الطلبات وبيانات تواصل العملاء، دون التحليلات.', en: 'Orders and customer contact details; no analytics.' },
  },
}

type PermissionText = Record<Permission, { name: LocalizedText, description: LocalizedText }>

const P: PermissionText = {
  'dashboard.view': { name: { ar: 'عرض لوحة المعلومات', en: 'View dashboard' }, description: { ar: 'نظرة عامة والمؤشرات الرئيسية.', en: 'Overview and key metrics.' } },
  'orders.read': { name: { ar: 'عرض الطلبات', en: 'View orders' }, description: { ar: 'قائمة الطلبات وتفاصيلها.', en: 'Order list and details.' } },
  'orders.export': { name: { ar: 'تصدير الطلبات', en: 'Export orders' }, description: { ar: 'تنزيل الطلبات بصيغة CSV أو Excel.', en: 'Download orders as CSV or Excel.' } },
  'orders.update': { name: { ar: 'تعديل الطلبات', en: 'Update orders' }, description: { ar: 'تغيير حالة الطلب.', en: 'Change order status.' } },
  'products.read': { name: { ar: 'عرض المنتجات', en: 'View products' }, description: { ar: 'الكتالوج والمقاسات والعبوات.', en: 'Catalogue, sizes and packs.' } },
  'products.write': { name: { ar: 'تعديل المنتجات', en: 'Edit products' }, description: { ar: 'الأسعار وبيانات المنتجات.', en: 'Prices and product details.' } },
  'inventory.read': { name: { ar: 'عرض المخزون', en: 'View inventory' }, description: { ar: 'المخزون في كل مستودع وتنبيهاته.', en: 'Stock per warehouse and alerts.' } },
  'inventory.adjust': { name: { ar: 'تعديل المخزون', en: 'Adjust inventory' }, description: { ar: 'تسويات الكميات وإعادة الطلب.', en: 'Stock adjustments and reorders.' } },
  'customers.read': { name: { ar: 'عرض العملاء', en: 'View customers' }, description: { ar: 'قائمة العملاء والشرائح.', en: 'Customer list and segments.' } },
  'customers.pii': { name: { ar: 'بيانات التواصل', en: 'Contact details' }, description: { ar: 'أرقام الجوال والعناوين والبريد كاملة.', en: 'Full phone numbers, addresses and e-mail.' } },
  'analytics.view': { name: { ar: 'عرض التحليلات', en: 'View analytics' }, description: { ar: 'المناطق والقنوات والشرائح.', en: 'Regions, channels and segments.' } },
  'marketing.view': { name: { ar: 'عرض التسويق', en: 'View marketing' }, description: { ar: 'أداء الكوبونات والحملات.', en: 'Coupon and campaign performance.' } },
  'finance.view': { name: { ar: 'عرض الأرقام المالية', en: 'View financials' }, description: { ar: 'التكاليف والهوامش والأرباح.', en: 'Costs, margins and profit.' } },
  'users.read': { name: { ar: 'عرض المستخدمين', en: 'View users' }, description: { ar: 'فريق العمل والأدوار.', en: 'Team members and roles.' } },
  'users.manage': { name: { ar: 'إدارة المستخدمين', en: 'Manage users' }, description: { ar: 'الدعوات وتغيير الأدوار.', en: 'Invitations and role changes.' } },
  'settings.manage': { name: { ar: 'إدارة الإعدادات', en: 'Manage settings' }, description: { ar: 'إعدادات المتجر.', en: 'Store settings.' } },
}

const GROUPS: { key: string, name: LocalizedText, permissions: Permission[] }[] = [
  { key: 'sales', name: { ar: 'المبيعات', en: 'Sales' }, permissions: ['dashboard.view', 'orders.read', 'orders.export', 'orders.update'] },
  { key: 'catalog', name: { ar: 'المنتجات والمخزون', en: 'Products & inventory' }, permissions: ['products.read', 'products.write', 'inventory.read', 'inventory.adjust'] },
  { key: 'customers', name: { ar: 'العملاء', en: 'Customers' }, permissions: ['customers.read', 'customers.pii'] },
  { key: 'insights', name: { ar: 'التحليلات', en: 'Insights' }, permissions: ['analytics.view', 'marketing.view', 'finance.view'] },
  { key: 'admin', name: { ar: 'الإدارة', en: 'Administration' }, permissions: ['users.read', 'users.manage', 'settings.manage'] },
]

export function roles(): RoleDto[] {
  return ROLE_IDS.map(id => ({ id, ...ROLE_TEXT[id], permissions: [...ROLE_PERMISSIONS[id]] }))
}

export function permissionGroups(): PermissionGroupDto[] {
  return GROUPS.map(g => ({ key: g.key, name: g.name, permissions: g.permissions.map(key => ({ key, ...P[key] })) }))
}
