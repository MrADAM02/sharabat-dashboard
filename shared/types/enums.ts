// String enums of the API contract. Values are camelCase, matching the .NET API's
// JsonStringEnumConverter(JsonNamingPolicy.CamelCase). See docs/PLAN.md "Mock API contract".

export type Channel = 'website' | 'salla' | 'noon' | 'amazon' | 'social' // social = Instagram/WhatsApp
export type OrderStatus = 'pending' | 'paid' | 'shipped' | 'delivered' | 'returned'
export type PaymentMethod = 'mada' | 'applePay' | 'tabby' | 'tamara' | 'cod'
export type CollectionCode = 'classic' | 'sports' | 'funky' | 'kids' | 'ankle' | 'crew' | 'noShow'
export type PackType = 'single' | 'pack3' | 'pack5' | 'giftBox'
export type SizeCode = 'kidsS' | 'kidsM' | 'kidsL' | 's' | 'm' | 'l' | 'xl'
export type CustomerSegment = 'new' | 'returning' | 'vip'
export type StockStatus = 'ok' | 'low' | 'out'
export type RoleId = 'admin' | 'storeManager' | 'marketing' | 'support'
export type Granularity = 'day' | 'week' | 'month'
export type CompareMode = 'previousPeriod' | 'previousYear' | 'none'
/** Additive: revenue, orders, units, grossProfit, newCustomers. Ratios: aov (SAR per order), returnRate (0–1). */
export type Metric = 'revenue' | 'orders' | 'units' | 'aov' | 'grossProfit' | 'newCustomers' | 'returnRate'
/** ISO 3166-2 code: 'SA-01' Riyadh … 'SA-14' Asir (13 regions; there is no SA-13). */
export type RegionCode = string
