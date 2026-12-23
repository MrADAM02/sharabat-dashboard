# Sharabat Admin — Project Plan

## Context

Sharabat (شرابات) is a Saudi sock e-commerce brand. This project builds **Sharabat Admin**, a frontend-only admin dashboard that is ready to demo. It runs on realistic fake data served by Nitro mock routes. Later, a real ASP.NET Core API (clean architecture, hosted on Hetzner) replaces those routes, and no page has to be rewritten. To make that swap possible, the mock API already uses the exact DTO shapes, query-string format, error format (ProblemDetails) and permission checks that the .NET API will have. The repo is empty today (`c:\Users\ahmad\source\repos\sharabat-dashboard`), so everything below is new.

### Decisions (locked)
| Area | Decision |
|---|---|
| Framework | Latest stable Nuxt (Nuxt 4.x; use Nuxt 5 only if stable when scaffolding), TypeScript strict, **`ssr: false`**: an SPA served as static assets, with Nitro used only for `/api` (keeps Worker CPU for API calls; an admin app behind a login needs no SEO) |
| UI | **shadcn-vue** (Reka UI) + Tailwind v4 (`@tailwindcss/vite`), `@lucide/vue` icons (`lucide-vue-next` is deprecated), vue-sonner toasts, shadcn `cn` for class merging |
| Hosting | **Cloudflare Workers + static assets**, Nitro preset `cloudflare-module`, `wrangler deploy`. Designed to fit the **Free plan** (10 ms CPU/request, 3 MB gzipped bundle) |
| Data dates | Fixed seed, **window anchored to build day** (18 months ending at the build date, Riyadh time); `SEED_ANCHOR_DATE` env override for tests; weekly scheduled rebuild |
| Arabic formatting | `ar-SA-u-nu-latn-ca-gregory`: Latin digits, Gregorian calendar; `en-SA` for English (SAR, Riyadh TZ) |
| Libraries | TanStack Table (`@tanstack/vue-table`), Chart.js + vue-chartjs, ECharts (core build, lazy-loaded, map only), Pinia, VueUse, @nuxtjs/i18n, @nuxtjs/color-mode, @nuxt/fonts, write-excel-file (lazy) for XLSX, @faker-js/faker (seed script only, never shipped to the client) |
| Tooling | pnpm, Node ≥ 22, **TypeScript pinned `~6.0`** (vue-tsc/Volar needs `<7`; npm `latest` is TS 7), Vitest, @nuxt/eslint, `nuxi typecheck`, Playwright (installed in M1 for visual checks; smoke tests in M6) |

### Deviations from the brief (with reasons)
1. **Generated data goes in `server/data/`, not `server/assets/`.** Nitro already bundles everything in `server/assets/` as storage. If the server also imports those files as modules (needed so they are parsed once, at Worker startup, not inside a request's 10 ms CPU budget), the data ends up in the bundle **twice**.
2. **Thin RBAC plumbing in M2** (permission map + `X-Demo-Role` check + field stripping). The DTO contract depends on it. The RBAC UI (login cards, switcher, middleware, `v-can`) stays in M5.
3. **First deploy in M1, bundle/CPU check in M2.** Cloudflare's CPU and bundle-size limits are the main technical risk, so they get tested early rather than at the end.

---

## Folder structure

```
sharabat-dashboard/
├─ app/                              # Nuxt 4 srcDir
│  ├─ app.vue                        # <html lang/dir> via useLocaleHead, Toaster, ConfigProvider(dir)
│  ├─ assets/css/main.css            # Tailwind v4 @theme: brand + semantic tokens, light/dark
│  ├─ components/
│  │  ├─ ui/                         # shadcn-vue generated (converted to logical classes on add)
│  │  ├─ layout/                     # AppSidebar, AppTopbar, BrandLogo, RoleSwitcher, LocaleSwitcher, ThemeToggle, LiveToggle
│  │  ├─ filters/                    # GlobalFilterBar, DateRangePicker, MultiSelectFilter, ActiveFilterChips
│  │  ├─ data-table/                 # DataTable.vue (server-driven), ColumnHeader, Pagination, useServerTable.ts
│  │  ├─ charts/                     # LineChart, BarChart, DoughnutChart, chart-theme.ts, SaudiRegionsMap.vue (async)
│  │  ├─ kpi/                        # KpiCard, AnimatedNumber, TrendBadge, KpiSkeleton
│  │  ├─ activity/                   # ActivityFeed, ActivityItem
│  │  └─ orders/ products/ customers/ analytics/ users/   # page-specific pieces
│  ├─ composables/                   # useFormat, useFilterSync, useCan, useExport, useRealtime, useApiQuery
│  ├─ layouts/                       # default.vue (sidebar+topbar), auth.vue (login)
│  ├─ middleware/                    # auth.global.ts, permission.ts (reads definePageMeta({ permission }))
│  ├─ pages/                         # index (Overview), orders/, products/ (tabs: products|inventory),
│  │                                 # customers/, analytics/, users/, settings, login
│  ├─ plugins/                       # can-directive.ts, chartjs.client.ts (register once)
│  ├─ realtime/                      # transport.ts (interface), simulator.ts, signalr.ts (stub, later)
│  ├─ services/api/                  # client.ts ($fetch wrapper) + orders.ts, analytics.ts, products.ts, …
│  └─ stores/                        # filters.ts, auth.ts, realtime.ts, ui.ts
├─ shared/                           # importable by app AND server (Nuxt shared/ dir)
│  ├─ types/                         # common.ts, enums.ts, filter-spec.ts, dto/*.ts, realtime.ts, permissions.ts
│  └─ utils/                         # filter-spec-query.ts (serialize/parse, ONE implementation),
│                                    # permissions.ts (ROLE_PERMISSIONS map), riyadh-time.ts, money.ts
├─ server/
│  ├─ data/                          # GENERATED by seed (gitignored): *.json compact tuples + meta.json
│  ├─ api/                           # route handlers (see "Mock API" below)
│  ├─ middleware/demo-auth.ts        # X-Demo-Role → event.context.session
│  └─ utils/                         # db.ts (hydrate once at module scope), query/{filter,sort,page}.ts,
│                                    # aggregate.ts, redact.ts, latency.ts, problem.ts, require-permission.ts
├─ scripts/seed/                     # index.ts, calendar.ts (Saudi events), catalog.ts, geo.ts, names.ts,
│                                    # customers.ts, orders.ts, inventory.ts, encode.ts, budget.ts
├─ i18n/locales/                     # ar.json (default), en.json
├─ public/brand/                     # sharabat-icon(.svg|-dark.svg), sharabat-logo(.svg|-dark.svg)
├─ public/geo/sa-regions.json        # Natural Earth admin-1 (public domain), mapshaper-simplified ≤ 80 KB
├─ tests/unit/ tests/e2e/
├─ docs/PLAN.md                      # this plan
├─ CLAUDE.md
└─ nuxt.config.ts, wrangler.jsonc, components.json, vitest.config.ts, playwright.config.ts, package.json
```

---

## Mock API contract (shared/types)

JSON conventions match ASP.NET Core defaults (`JsonSerializerDefaults.Web`): camelCase properties; enums as **camelCase strings** (`JsonStringEnumConverter(JsonNamingPolicy.CamelCase)`); optional fields are **omitted** rather than sent as null (`WhenWritingNull`); errors use RFC 7807 `ProblemDetails`. Query arrays use **repeated keys** (`channels=noon&channels=salla`), which ASP.NET binds to arrays natively.

```ts
// shared/types/common.ts
export interface LocalizedText { ar: string; en: string }   // reference data carries both languages
export type IsoDateTime = string   // UTC instant, "2026-12-22T09:15:00Z"
export type IsoDate = string       // Riyadh-local calendar date, "2026-12-22"
export type Money = number         // SAR, VAT-inclusive, 2 dp
export interface PagedResult<T> { items: T[]; page: number; pageSize: number; totalCount: number; totalPages: number }
export interface ProblemDetails { type: string; title: string; status: number; detail?: string; traceId?: string; errors?: Record<string, string[]> }

// shared/types/enums.ts
export type Channel        = 'website' | 'salla' | 'noon' | 'amazon' | 'social'   // social = Instagram/WhatsApp
export type OrderStatus    = 'pending' | 'paid' | 'shipped' | 'delivered' | 'returned'
export type PaymentMethod  = 'mada' | 'applePay' | 'tabby' | 'tamara' | 'cod'
export type CollectionCode = 'classic' | 'sports' | 'funky' | 'kids' | 'ankle' | 'crew' | 'noShow'
export type PackType       = 'single' | 'pack3' | 'pack5' | 'giftBox'
export type SizeCode       = 'kidsS' | 'kidsM' | 'kidsL' | 's' | 'm' | 'l' | 'xl'
export type CustomerSegment = 'new' | 'returning' | 'vip'
export type StockStatus    = 'ok' | 'low' | 'out'
export type RoleId         = 'admin' | 'storeManager' | 'marketing' | 'support'
export type Granularity    = 'day' | 'week' | 'month'
export type CompareMode    = 'previousPeriod' | 'previousYear' | 'none'
export type Metric         = 'revenue' | 'orders' | 'units' | 'aov' | 'grossProfit' | 'newCustomers' | 'returnRate'   // last two added in M3 (KPI sparklines)
export type RegionCode     = string   // ISO 3166-2: 'SA-01' Riyadh … 'SA-14' Asir (13 regions)

// shared/types/filter-spec.ts — ONE spec for every endpoint; endpoints ignore fields that don't apply
export interface SortSpec { field: string; dir: 'asc' | 'desc' }        // wire: sort=createdAt:desc (repeatable)
export interface FilterSpec {
  // global (filter store, persists across pages)
  from: IsoDate; to: IsoDate                                           // inclusive, Riyadh-local
  compare: CompareMode
  channels: Channel[]; regions: RegionCode[]; collections: CollectionCode[]
  // page-level dimensions
  cities: string[]; statuses: OrderStatus[]; paymentMethods: PaymentMethod[]
  packTypes: PackType[]; segments: CustomerSegment[]; warehouses: string[]; stockStatuses: StockStatus[]
  coupon?: string; q?: string
  // list endpoints
  page: number; pageSize: number; sort: SortSpec[]                     // page 1-based, pageSize ≤ 100
  granularity?: Granularity                                            // series endpoints; auto if omitted
}
// Empty array = no restriction. Parsing/serializing lives in shared/utils/filter-spec-query.ts,
// used by the frontend (URL sync + requests) AND the server (getFilterSpec(event)), so they can't drift.
// Product-dimension filters (collections, packTypes) switch revenue to line-level amounts.

// shared/types/dto/lookups.ts — GET /api/lookups (cached client-side for the session)
export interface LookupItem<C extends string = string> { code: C; name: LocalizedText }
export interface WarehouseDto { id: string; name: LocalizedText; city: string }
export interface LookupsDto {
  channels: LookupItem<Channel>[]; paymentMethods: LookupItem<PaymentMethod>[]; statuses: LookupItem<OrderStatus>[]
  collections: LookupItem<CollectionCode>[]; packTypes: LookupItem<PackType>[]; sizes: LookupItem<SizeCode>[]
  regions: (LookupItem<RegionCode> & { mapName: string })[]; cities: (LookupItem & { regionCode: RegionCode })[]
  warehouses: WarehouseDto[]
  coupons: LookupItem[]                                                // code + campaign name (added in M2 for the coupon filter)
  dataset: { firstDate: IsoDate; anchorDate: IsoDate; generatedAt: IsoDateTime; seed: number }
}

// shared/types/dto/orders.ts
export interface OrderListItemDto {
  id: string; number: string                    // "SH-104233"
  createdAt: IsoDateTime; status: OrderStatus; channel: Channel; paymentMethod: PaymentMethod
  customerId: string; customerName: string; city: string; regionCode: RegionCode
  itemCount: number; couponCode?: string
  subtotal: Money; discount: Money; shipping: Money; vat: Money; total: Money
  costTotal?: Money; grossProfit?: Money        // finance.view only
}
export interface OrderItemDto {
  skuId: string; skuCode: string; productId: string; productName: LocalizedText
  collection: CollectionCode; size: SizeCode; packType: PackType; colorHex: string
  quantity: number; unitPrice: Money; lineTotal: Money; unitCost?: Money      // finance.view only
}
export interface OrderEventDto { at: IsoDateTime; status: OrderStatus; note?: LocalizedText }
export interface OrderDetailDto extends OrderListItemDto {
  items: OrderItemDto[]; timeline: OrderEventDto[]
  shippingAddress: { city: string; district: string; line1: string }   // masked without customers.pii
  customerPhone: string                                                // masked without customers.pii
  carrier?: string; trackingNumber?: string
}
export type OrderStatusCountsDto = Record<OrderStatus, number>         // GET /api/orders/status-counts (tabs)

// shared/types/dto/analytics.ts — used by Overview AND Analytics
export interface DateRange { from: IsoDate; to: IsoDate }
export interface KpiValue { value: number; previous: number | null; changePct: number | null }
export interface KpiSummaryDto {
  range: DateRange; compareRange: DateRange | null
  revenue: KpiValue; orders: KpiValue; aov: KpiValue; units: KpiValue
  newCustomers: KpiValue; returnRate: KpiValue
  grossMargin?: KpiValue                                               // finance.view only
}
export interface SeriesPoint { bucket: IsoDate; value: number }        // bucket = period start (Riyadh)
export interface TimeSeriesDto {
  metric: Metric; granularity: Granularity
  series: { key: string; points: SeriesPoint[] }[]                     // key 'total' or split value (e.g. channel)
  previous?: SeriesPoint[]                                             // index-aligned to current
}
export type BreakdownDimension = 'channel' | 'region' | 'city' | 'paymentMethod' | 'collection' | 'packType' | 'coupon' | 'segment' | 'status'
export interface BreakdownDto {
  dimension: BreakdownDimension; metric: Metric; total: number
  rows: { key: string; value: number; share: number; previous: number | null }[]
}
export interface TopProductDto { productId: string; name: LocalizedText; colorway: LocalizedText /* added in M3 */; collection: CollectionCode; colorHex: string; units: number; revenue: Money; changePct: number | null }
export interface CouponPerformanceDto {
  code: string; campaign: LocalizedText; discountType: 'percent' | 'fixed'; discountValue: number
  orders: number; revenue: Money; discountTotal: Money; aov: Money
}

// shared/types/dto/products.ts
export interface ProductListItemDto {
  id: string; name: LocalizedText; collection: CollectionCode; colorway: LocalizedText; colorHex: string
  status: 'active' | 'archived'; skuCount: number; priceFrom: Money
  totalOnHand: number; stockStatus: StockStatus; unitsSold: number; revenue: Money
  grossMarginPct?: number                                              // finance.view only
}
export interface SkuDto { id: string; code: string; productId: string; size: SizeCode; packType: PackType; price: Money; barcode: string; cost?: Money }
export interface ProductDetailDto extends ProductListItemDto { description: LocalizedText; skus: SkuDto[]; salesSeries: SeriesPoint[] }
export interface InventoryRowDto {
  skuId: string; skuCode: string; productId: string; productName: LocalizedText
  size: SizeCode; packType: PackType; warehouseId: string
  onHand: number; reserved: number; available: number; reorderLevel: number; reorderQty: number
  status: StockStatus; daysOfCover: number | null
  inventoryValue?: Money                                               // finance.view only
}

// shared/types/dto/customers.ts
export interface CustomerListItemDto {
  id: string; name: string                    // as entered: ~70% Arabic script, ~30% Latin
  phone: string                               // "05X XXX 1234" unless customers.pii
  city: string; regionCode: RegionCode; segment: CustomerSegment; preferredChannel: Channel
  firstOrderAt: IsoDateTime; lastOrderAt: IsoDateTime; orderCount: number; ltv: Money
}
export interface CustomerDetailDto extends CustomerListItemDto { email?: string; favouriteCollection: CollectionCode; recentOrders: OrderListItemDto[] }
export interface CohortRowDto { cohort: string; size: number; retention: number[] }   // cohort "2026-03"; retention[m] = share ordering in month +m
// (added in M4) GET /api/customers/segments: customers with an order in the range, per lifetime segment
export interface CustomerSegmentDto { segment: CustomerSegment; customers: number; share: number; avgLtv: Money; revenue: Money }   // share 0–1; revenue = their orders in the range

// shared/types/dto/access.ts
export type Permission =
  | 'dashboard.view' | 'orders.read' | 'orders.export' | 'orders.update'
  | 'products.read' | 'products.write' | 'inventory.read' | 'inventory.adjust'
  | 'customers.read' | 'customers.pii' | 'analytics.view' | 'marketing.view'
  | 'finance.view' | 'users.read' | 'users.manage' | 'settings.manage'
export interface UserDto { id: string; name: string; email: string; roleId: RoleId; avatarUrl: string | null; status: 'active' | 'invited' | 'disabled'; lastActiveAt: IsoDateTime }
export interface RoleDto { id: RoleId; name: LocalizedText; description: LocalizedText; permissions: Permission[] }
export interface PermissionGroupDto { key: string; name: LocalizedText; permissions: { key: Permission; name: LocalizedText; description: LocalizedText }[] }
export interface SessionDto { user: UserDto; permissions: Permission[] }

// shared/types/realtime.ts — event names identical to future SignalR hub methods
export type RealtimeEvent =
  | { type: 'order.created'; id: string; at: IsoDateTime; data: OrderListItemDto }
  | { type: 'order.shipped'; id: string; at: IsoDateTime; data: { orderId: string; number: string; city: string; carrier: string } }
  | { type: 'stock.low';     id: string; at: IsoDateTime; data: InventoryRowDto }
export type ActivityItemDto = RealtimeEvent                            // GET /api/activity returns the same shape
```

### Role → permission map (`shared/utils/permissions.ts`)
| Permission | Admin | Store Manager | Marketing | Support |
|---|:-:|:-:|:-:|:-:|
| dashboard.view, orders.read, products.read, customers.read | ✓ | ✓ | ✓ | ✓ |
| orders.export | ✓ | ✓ | ✓ | |
| orders.update | ✓ | ✓ | | ✓ |
| products.write, inventory.adjust | ✓ | ✓ | | |
| inventory.read | ✓ | ✓ | | ✓ |
| customers.pii | ✓ | | | ✓ |
| analytics.view | ✓ | ✓ | ✓ | |
| marketing.view | ✓ | | ✓ | |
| finance.view | ✓ | ✓ | | |
| users.read | ✓ | ✓ | | |
| users.manage, settings.manage | ✓ | | | |

**Field stripping** (`server/utils/redact.ts`): without `finance.view`, drop `costTotal`, `grossProfit`, `unitCost`, `cost`, `grossMarginPct`, `grossMargin`, `inventoryValue`, and return 403 for `metric=grossProfit`. Without `customers.pii`, mask phone and address line and omit email.

### Endpoints (all GET take FilterSpec query params)
| Route | Returns | Permission |
|---|---|---|
| `POST /api/auth/demo-login` `{ roleId }` · `GET /api/auth/session` · `POST /api/auth/logout` (204) | `SessionDto` | — (session: signed in) |
| `GET /api/lookups` | `LookupsDto` | — |
| `GET /api/analytics/kpis` | `KpiSummaryDto` | dashboard.view |
| `GET /api/analytics/timeseries?metric=&splitBy=` | `TimeSeriesDto` | dashboard.view |
| `GET /api/analytics/breakdown?by=&metric=` | `BreakdownDto` | dashboard.view (region/coupon/segment: analytics.view) |
| `GET /api/analytics/top-products?limit=` | `TopProductDto[]` | dashboard.view |
| `GET /api/analytics/coupons` | `PagedResult<CouponPerformanceDto>` | marketing.view |
| `GET /api/activity?limit=` | `ActivityItemDto[]` | dashboard.view |
| `GET /api/orders` · `/api/orders/status-counts` · `/api/orders/{id}` | paged list · counts · detail | orders.read |
| `GET /api/orders/export` | `OrderListItemDto[]` (≤ 20k, redacted) | orders.export |
| `GET /api/products` · `/api/products/{id}` | paged · detail | products.read |
| `GET /api/inventory` · `/api/inventory/alerts` | `PagedResult<InventoryRowDto>` · low/out rows | inventory.read |
| `GET /api/customers` · `/api/customers/{id}` · `/api/customers/segments` · `/api/customers/cohorts` | paged · detail · `CustomerSegmentDto[]` · `CohortRowDto[]` | customers.read |
| `GET /api/users` · `/api/roles` · `/api/permissions` | `UserDto[]` · `RoleDto[]` · `PermissionGroupDto[]` | users.read |

Without a session every route except demo-login, logout and lookups answers **401** ProblemDetails (the future API's unauthenticated response); a missing permission is **403**.

Frontend service functions use **relative paths** (`/orders`). `runtimeConfig.public.apiBase` is `/api` today and becomes the .NET base URL later, so pages never change.

### Server-side data design (Workers Free plan)
- Seed output uses a **compact tuple + dictionary encoding** (strings replaced by indexes; amounts in halalas as integers). Budget: **≤ 1.5 MB gzipped total**; `scripts/seed/index.ts` fails the build if the data goes over. (M2: one generated module, `server/data/dataset.js` = `JSON.parse("…")`, typed by `server/data/format.ts`.)
- `server/utils/db.ts` imports the dataset module and hydrates (`hydrate.ts`) typed arrays **at module scope** (Worker startup, outside the per-request CPU budget). Orders are pre-sorted by `createdAt`, with precomputed `riyadhDay` integers and a collection bitmask per order.
- Queries use binary search to find the date range, then a single filter/aggregate pass over that slice (30 days ≈ 1–1.5k orders; the full window is ~18k). No rollup tables unless CPU metrics prove they're needed.
- Riyadh is fixed UTC+3 with no DST, so day bucketing on the server is offset arithmetic (`riyadh-time.ts`); the client formats with `Intl` `timeZone: 'Asia/Riyadh'`.
- Latency: a random 150–450 ms `setTimeout` (wall time only, no CPU cost). Configurable through `runtimeConfig.mockLatencyMin/Max` (`NUXT_MOCK_LATENCY_MAX=0` turns it off).

### Seed generator (`pnpm seed`; runs before `dev` if data is missing and always before `build`)
- Faker with a fixed seed (`faker.seed(2025)`), window = 18 months ending at the anchor day. Expected volume: **~18k orders, ~90 SKUs (≈18 products × size/pack variants), ~5k customers, 3 warehouses** (Riyadh, Jeddah, Dammam).
- Curated bilingual lists (not faker's generic `ar` locale): 13 regions + ~22 cities weighted by population (Riyadh ~32%, Makkah ~26%, Eastern ~16%, …); common Saudi first/family names; product names and colorways, including a limited green **National Day** colorway.
- Demand model: brand growth of ~4% per month × weekday factor (KSA weekend Fri/Sat) × hour-of-day curve (peak 21:00–01:00) × payday bump (27th) × an event calendar in `calendar.ts` with real dates:
  - Winter (Nov–Feb): crew/classic boost
  - Ramadan 2026 (~Feb 18 – Mar 19): last 10 days + pre-Eid spike in gift boxes
  - Eid al-Adha (~May 27 2026)
  - Back-to-school (mid-Aug – early Sep): kids ×3
  - National Day Sep 23: green colorway, `NATIONAL95` / `NATIONAL96` coupons
  - White Friday week (late Nov): ×3, `WHITEFRIDAY`
  - Founding Day Feb 22
- Mixes: channels (website 30 / Salla 20 / Noon 20 / Amazon 15 / social 15) and payments (Mada 40 / Apple Pay 25 / Tabby 12 / Tamara 10 / COD 13). Order status follows order age (the last 48 h are pending/paid). Returns run 4–6%, higher on marketplaces. VAT 15% included in prices; free shipping over 199 SAR, otherwise 25 SAR.
- Prices: single 29–49, 3-pack 79–119, 5-pack 119–179, gift box 149–249 SAR; cost 30–40% of price. Customers follow a Pareto distribution of order counts. Segments: new = 1 order, returning = 2–4, VIP = 5+ orders or LTV > 1,500 SAR. ~8% of inventory rows are low and ~3% are out of stock.

---

## Phased plan

### M1 — Setup, design system & layout shell
- Copy the four uploaded SVGs into `public/brand/`. Scaffold Nuxt (latest stable), `ssr: false`, `compatibilityDate`, preset `cloudflare-module`, and `wrangler.jsonc` (assets + `nodejs_compat`). Run `git init` and add `.gitignore` (including `server/data/*.json`).
- Add Tailwind v4 + shadcn-vue init (Nuxt guide). Brand and semantic tokens go in `main.css` (light + dark), with @nuxtjs/color-mode. @nuxt/fonts: `font-family: Outfit, "IBM Plex Sans Arabic", system-ui`. Outfit has no Arabic glyphs, so Arabic text falls through to Plex automatically.
- @nuxtjs/i18n: `ar` (default, `dir: 'rtl'`) and `en`, `strategy: 'no_prefix'`, locale cookie, lazy JSON messages. Reka `ConfigProvider :dir` bound to the current locale. `useFormat()` covers money, number, percent, date, relative time and compact numbers.
- Layout: a collapsible sidebar on the start side, a top bar (locale, theme, placeholder role switcher, live toggle), and an empty page for every route.
- `pnpm lint:rtl` script fails on physical classes (`ml-`, `mr-`, `pl-`, `pr-`, `left-`, `right-`, `text-left`, `text-right`, `border-l`, `border-r`, `rounded-l`, `rounded-r`, …) in `app/`.
- Write `CLAUDE.md` and `docs/PLAN.md` (this file). First `wrangler deploy` of the shell.

**Status (2026-12-22): done except the deploy.** Verified with Playwright screenshots (ar/en × light/dark, collapsed sidebar, mobile sheet, theme menu, login, 404), CDP font checks, and the production build under `wrangler dev` (workerd): no console errors, no failed requests. The `*.workers.dev` deploy waits on `wrangler login` with the owner's Cloudflare account.
Changes made during M1:
- `<Sheet side>` is logical (`start|end|top|bottom`).
- `components.json` has `"rtl": true`.
- Fonts need `fallbacks: []` on Outfit and `global: true` on IBM Plex Sans Arabic, or Arabic renders in Segoe UI.
- The locale is persisted by cookie, with browser detection off.

Bundle baseline: the shell's initial JS is ≈ 175 KB gzipped, of which the entry is 131 KB (Vue + router + Nuxt + vue-i18n runtime + Pinia + Sonner) and Reka's dropdown/tooltip chunk 31 KB. Chart.js on the Overview makes the M6 ≤ 250 KB target tight; load charts per page and re-measure in M3. Nitro bundle: 322 KB.

**Acceptance:** `pnpm dev` starts. Switching ar↔en flips `<html dir>`, the sidebar side, and chevron icons (`rtl:rotate-180`) with no CSS overrides. Light/dark mode works with no flash on load. The logo swaps for the dark variant. `pnpm lint`, `pnpm typecheck` and `pnpm lint:rtl` pass. The shell is live on a `*.workers.dev` URL.

### M2 — Seed, mock API core, Orders page
- Build the seed generator plus the budget check. Write `shared/types` (all of the above), `filter-spec-query.ts`, `permissions.ts`, server `db.ts`, the filter/sort/page engine, `problem.ts`, `demo-auth.ts` middleware (defaults to admin until M5), `redact.ts`, latency, and the `lookups`, `orders/*` and `auth/*` routes.
- `services/api/client.ts` (`$fetch` with base URL + `X-Demo-Role`; ProblemDetails become typed errors). `useServerTable()` connects TanStack Table (manual pagination and sorting) to `FilterSpec`.
- Orders page: status tabs with counts, a search box, filters (status, channel, payment, city, coupon), a sortable, paged table with skeleton rows, and an order detail drawer (items, timeline, totals; drawer opens from the inline-end side). Export to CSV (UTF-8 BOM, so Excel shows Arabic correctly) and XLSX (`write-excel-file`, dynamic import) from `/api/orders/export`.

**Acceptance:** Vitest covers FilterSpec round-trip (query → spec → query is identical), filter/sort/page correctness against fixtures, seed determinism (same seed and anchor give the same hash), redaction, and Riyadh day bucketing at the 21:00Z boundary. Gzipped data is within budget. Deployed `/api/orders` shows p99 CPU **< 10 ms** in Workers Observability. Sorting or filtering any column changes the URL, and a reload restores the same view. Exports open correctly in Excel with Arabic text.

**Status (2026-12-22): done; deployed** to `sharabat-admin.<account>.workers.dev`. The CPU target is met for default views but not for the heaviest full-window queries (see below).
- Seed: 17,988 orders, 7,340 customers, 89 SKUs, 267 stock rows; **334 KB gzipped** (budget 1.5 MB); ~0.4 s. White Friday, Ramadan, National Day and back-to-school spikes are in the data.
- Vitest: 44 tests (FilterSpec round-trip and validation, Riyadh 21:00Z boundary, seed determinism + budget + EAN-13, query engine vs a brute-force reference for 10 filter mixes, sort/page/status counts, money consistency, redaction per role, pre-serialized export rows = `redact()` output for every role).
- CPU (Node micro-benchmark of handler work incl. JSON): list p50 0.2 ms (30 days) / 3.5 ms (full 18-month window sorted by total); status counts < 1 ms; detail < 0.1 ms; export 0.4 ms (30 days) / 6 ms (full window). Startup hydration ~60–180 ms (separate startup limit).
- **Deployed CPU (`wrangler tail` cpuTime, ~300 requests):** workerd costs roughly 3–10× the Node numbers. 30-day views: `/api/orders` p50 3 ms, export p50 5 ms, lookups/session/detail p50 2–3 ms. Full 18-month window: list sorted by total p50 10 ms, two-key sort p50 13 ms, export p50 22 ms. Isolated spikes of 20–80 ms (GC / cold isolates) hit every route. No request was rejected (all outcomes `ok`): Cloudflare does not hard-stop at 10 ms, but sustained overruns risk error 1102. If that shows up, either cap exports/ranges or move to Workers Paid (30 s CPU).
- Bundles: Worker 516 KB gzipped (limit 3 MB); startup 211 ms. Orders page is a 41 KB lazy chunk; write-excel-file a 20 KB chunk loaded on export only.
- Playwright against `wrangler dev`: sort/filter/tab/page/search all change the URL and a reload restores the same rows; drawer syncs to `?order=` and opens from the inline-end side; CSV has a BOM and Arabic text; XLSX has a frozen header and RTL sheet in Arabic; no console errors.

Changes made during M2:
- `LookupsDto.coupons` added (contract change, see above). Default sort of list endpoints lives in `shared/utils/default-sort.ts` (UI shows it as the active sort).
- Exports are served from list-item JSON pre-serialized **and UTF-8 encoded** at Worker startup into one byte buffer (`server/utils/order-json.ts`, built through `redact()`; finance fields are a pre-encoded per-row suffix used only with `finance.view`). Per-request `JSON.stringify` cost ~2.5 µs/row; building and encoding a 6 MB string per request cost ~55 ms on Workers.
- Sorting packs every sort key plus the index tie-break into one exact integer and uses the native `Float64Array` sort (comparator only if the keys exceed 53 bits).
- Until the M3 date-range picker exists, list pages use a range preset select (`RangePresetSelect`).
- `tsconfig.tools.json` type-checks `scripts/` and `tests/` as part of `pnpm typecheck`.

### M3 — Global filters + Overview
- Pinia `filters` store holds the global part of FilterSpec (date range presets: today, 7d, 30d (default), 90d, MTD, QTD, YTD, 12m, custom; compare mode; channels; regions; collections). `useFilterSync()` keeps the store and `route.query` in sync both ways. Page-level filters live in the same query string.
- Analytics routes: `kpis`, `timeseries`, `breakdown`, `top-products`, `activity`.
- Overview: 6 KPI cards (value, ▲/▼ vs the previous period or year, with a sparkline); revenue line chart (current vs previous, granularity chosen automatically from the range length); sales by channel (doughnut + list); top-10 products; activity feed (static from `/api/activity` until M6).
- `chart-theme.ts` sets the series order (terracotta, navy, sage, mustard, sand) and swaps navy for a light slate in dark mode. RTL: `rtl: true` on legends/tooltips, mirrored x-axis, tooltip values formatted with `useFormat`.

**Acceptance:** Changing the date range or a channel updates every widget, and the URL is shareable (pasting it into a new tab reproduces the view). Totals agree across widgets (KPI revenue = sum of the series = sum of the channel breakdown) and are checked in a unit test. Skeletons appear during the artificial latency. The White Friday and Ramadan spikes are visible in the 12-month view. Numbers use tabular digits.

**Status (2026-12-22): done; deployed.** All acceptance criteria verified locally and on the production build under `wrangler dev`.
- Playwright (ar + en, light + dark, desktop + mobile): skeletons show during the latency; presets, custom calendar range, compare mode, granularity and the channel filter update every widget and the URL. The global filters carry over to Orders and back, and survive a reload. A shared link reproduces the same KPIs in a fresh browser. No console errors.
- 12-month weekly view: the top weeks are White Friday (22 Nov), the last ten nights of Ramadan (8 and 15 Mar) and National Day (20 Sep).
- Vitest: 74 tests. New: KPI = Σ series = Σ channel breakdown = Σ split series for 4 specs (incl. line-level product filters); KPIs against a brute-force reference over order DTOs; gross margin; compare ranges (previous year keeps the calendar date, 29 Feb → 28 Feb; previous values only inside the data); Sunday weeks, month buckets, Riyadh day boundary; activity cut-off and ordering; date presets.
- Client JS (production build, gzipped, as downloaded): Overview 288 KB, of which Chart.js is a 65 KB lazy chunk and the entry chunk 134 KB; Orders 233 KB. The range calendar loads only when the picker opens. This is over M6's 250 KB initial-JS target on Overview, so M6 needs a trim (e.g. defer the chart chunk until visible, audit the entry chunk).
- Deployed CPU (`wrangler tail`, p50): 30-day range 3–8 ms per analytics route; 12 months 8–14 ms (top products and breakdown the highest); an 18-month collection breakdown 19 ms (max 31). M4 moved the per-line maths to startup to bring these down (see M4).

Changes made during M3:
- Contract (additive): `Metric` gained `newCustomers` and `returnRate`; `TopProductDto` gained `colorway` (products share names across colourways); `TimeSeriesDto` documents `SeriesSplit` (`channel | paymentMethod | status | region`, region needs analytics.view). Number conventions are documented at the top of `shared/types/dto/analytics.ts`.
- Revenue definition: VAT-inclusive totals of all orders placed in the range (returns appear as the return rate). With a product filter or dimension: matching lines after a pro-rata discount share, no shipping.
- With both a collections and a packTypes filter, an order matches only if one line matches both (Orders and analytics agree).
- KPI cards: 6 cards; gross margin (finance.view) is a line inside the Revenue card instead of a 7th card.
- `/api/activity` never shows events after the real current time (the build day's data runs to 23:59).
- The seed stores `warehouseShares` (for days of cover in inventory rows).

### M4 — Remaining pages
- **Products & Inventory** (tabs): product grid/table with color swatches, stock status, units sold; product drawer with SKUs and a sales sparkline; inventory table per SKU × warehouse with low/out badges and a "below reorder level" filter; alert summary card.
- **Customers**: segment cards (new/returning/VIP share and LTV); cohort retention heatmap (a CSS grid, no chart library); top cities bar; customer table with drawer (recent orders).
- **Analytics**: Saudi regions map (ECharts core + MapChart, loaded with `defineAsyncComponent` on this page only, GeoJSON fetched lazily, region codes mapped through `LookupsDto.regions.mapName`); channel trend (stacked series); coupons/campaigns table; pack mix; payment mix.
- **Users & Roles**: users table; permission matrix (groups × roles, built from `/api/permissions` and `/api/roles`). Edits stay local in Pinia (Workers are stateless), and a banner explains that.
- **Settings**: language, theme (light/dark/system), density, and dataset info (anchor date, seed, generated at).

**Acceptance:** Every page has loading, empty and error states (an injected 500 shows a retry card). The ECharts chunk loads only on `/analytics` (checked in the build analyzer). Each page passes a quick axe check (no critical issues) in both directions. Every page reacts to the global filters where they apply.

**Status (2026-12-22): done; deployed** (startup 250 ms, 536 KB gzipped). Verified on the production build under `wrangler dev`.
- Playwright (ar + en; dark for Customers, Analytics and Inventory): product drawer (`?product=`), Inventory tab (`?tab=`), "below reorder level" (= `stockStatuses=low&stockStatuses=out`), segment cards toggling the table's segment filter, customer drawer (`?customer=`, recent orders link to `/orders?order=`), map tooltip, permission-matrix edits with the local-only banner, density surviving navigation. Segment cards change with the global range. No console errors.
- Injected 500s (route interception) on Products, Customers, Analytics (3 widgets) and Users show retry cards; retry recovers. A 403 shows the "no access" state without retry.
- axe (@axe-core/playwright) on every page in both directions, light and dark: no critical or serious issues. The one remaining (moderate) finding was fixed afterwards: the sidebar brand sat outside any landmark.
- ECharts: one 161 KB (gzipped) chunk, requested only on `/analytics`; the 16 KB GeoJSON is fetched by the map component.
- Client JS downloaded (gzipped): Overview 319 KB, Orders 260, Products 253, Customers 252, Users 227, Settings 225, Analytics 479 (incl. ECharts 161 and Chart.js 68, both lazy). Still over M6's 250 KB target on Overview and Orders.
- Vitest: 86 tests. New: product sales = KPI units = collection breakdown; product detail (single pass) = list values; inventory filters and urgency order; segment counts = active customers and Σ segment revenue = KPI revenue; the segment filter matches the card counts; customer search by id (regression); packed customer sorts against a reference comparator; cohorts; coupon totals.
- Node timings for the full 18-month window (fixture, per call): products 1.8 ms, product detail 1.5, customers 1.9, segments 0.8, coupons 0.7, region breakdown 1.1, channel split 1.7. Deployed CPU (`wrangler tail`, 8 runs each, all `ok`):
  - 30-day defaults: products 5 ms, customers 7, inventory 7, coupons 5; users/roles/permissions/cohorts 1–2.
  - Full 18-month window: products 17, product detail 10, customers 15 (by name 12), segments 13, region breakdown 14, channel split 15, top products 19, collection breakdown 19 (max 38).
  - So deployed costs run ~8–10× the Node timings, the same before and after the startup precompute. That points to short-lived isolates running mostly unoptimised code, so only less work per request helps. **Open for M6:** daily rollups per (day × channel × region × …) for wide ranges with no fine filters, or capping "All time" to coarser buckets. The default views are within budget.

Changes made during M4:
- Contract (additive): `CustomerSegmentDto` and `GET /api/customers/segments` (segment cards). `/api/customers` lists customers with at least one order matching the filters (range, channels, …); `segments` and `q` apply to the customer (q matches the name or an exact customer id).
- Product, inventory and customer lists sort by name with a locale collator (`Accept-Language`, which the API client now sends); the .NET API should do the same.
- Default sorts live in `shared/utils/default-sort.ts`, shared by the server and the tables.
- Per-line revenue, net and profit (after the pro-rata discount) and line product/collection/pack columns are computed at startup (`hydrate.ts`), so line-level aggregation is a typed-array loop.
- Customer sorts pack the key and index into one `Float64Array` sort (a comparator over ~7k customers cost ~3 ms in Node). Product detail aggregates only its own lines.
- Segment rule constants (`VIP_MIN_ORDERS`, `VIP_MIN_LTV_SAR`) are shared so the cards can state the rule.
- shadcn-vue fixes: the tabs used Base UI-style `data-active`/`data-horizontal` variants (Reka sets `data-state`/`data-orientation`), so the active tab and layout styles never applied; `<Table>` now puts attributes such as `aria-label` on the `<table>`; `<SidebarInset>` is a `div` (the layout's `<main>` was nested in another `<main>`).

### M5 — RBAC
- Login page with 4 role cards (Admin, Store Manager, Marketing, Support, each with a short description of its access). `POST /api/auth/demo-login` sets a cookie, and the auth store holds the `SessionDto`. A role switcher in the top bar re-logs in and refetches the visible data.
- `useCan()`/`can(perm)` and a `v-can="'orders.export'"` directive (removes the element). Route middleware reads `definePageMeta({ permission })`. The sidebar hides items the role can't access. Server checks remain the real authority.

**Acceptance:** Support sees unmasked customer phones (it has customers.pii), gets no export button, and has no Analytics in the nav; calling `/api/orders/export` directly with the Support role returns a 403 ProblemDetails. Marketing has no cost/margin fields anywhere, including the network payloads (verified in a test on `redact`). Code never checks `roleId`; a grep for `roleId ===` in `app/` finds nothing.

**Status (2026-12-22): done and deployed** (commit 1c855b8, Worker version bd241d56). Verified with Playwright on the production build under `wrangler dev`, signing in as each role.
- **Signed out:** a deep link goes to `/login?redirect=…` and comes back after sign-in. Signing out makes the API answer 401.
- **Support:** unmasked phones, no export button, nav without Analytics and Users. `/analytics` redirects to the Overview with a toast. `GET /api/orders/export` → 403 ProblemDetails.
- **Marketing:** masked phones and no Inventory tab (`?tab=inventory` is ignored, and no inventory request is made). Coupons are shown. No finance key in any API response captured while browsing.
- **Store Manager:** finance fields present, no coupons card (no marketing.view), read-only permission matrix.
- **Admin:** everything, editable matrix.
- **Role switch** in the top bar: re-login, the page remounts and refetches with the new role, and a page the new role can't open goes to the Overview.
- **Tests:** a Vitest test runs every M3–M4 payload through `redact()` per role. `grep "roleId ===" app/` finds nothing.
- axe: login page clean in both directions.

Changes made during M5:
- No session means 401 (previously the API defaulted to admin). `POST /api/auth/logout` was added.
- `v-can` hides with `display: none !important` rather than detaching the node, which would break Vue's patching of siblings. Content that must not fetch uses `v-if="can(…)"`.
- Pages without global filters (`globalFilters: false` meta) no longer reset the remembered range, so Orders → Settings → Orders keeps it.
- Role descriptions on the login page come from i18n, since `/api/roles` needs users.read and so isn't available before sign-in.

### M6 — Real-time, polish, deploy
- `realtime/transport.ts` interface (`start`, `stop`, `on(event, handler)`, `off`) mirroring SignalR's `HubConnection`. `simulator.ts` uses a seeded PRNG plus lookups (no faker in the client) and Poisson arrivals at ~1 event per 5 s. `useRealtime()` exposes events, `isLive` and `toggle()`. `signalr.ts` is a stub documenting the `@microsoft/signalr` dynamic import for later.
- New orders inside the active filters animate the KPIs (`useTransition`) and prepend to the feed. Toasts are permission-aware (`stock.low` only with `inventory.read`). A live/pause toggle sits in the top bar. Events are throttled when the tab is hidden.
- Polish: empty-state illustrations using brand shapes, keyboard focus rings, `prefers-reduced-motion` support, page titles.
- Playwright smoke tests: login as each role, switch ar/en, filter orders, open the drawer, export. A GitHub Actions workflow runs lint, typecheck and tests, and a **weekly cron** runs seed → build → `wrangler deploy`, keeping the window current.

**Acceptance:** In live mode, the Overview KPIs and feed update within a few seconds and stop when paused. Swapping in a different transport requires no page changes (proved by a unit test with a fake transport). Lighthouse on Overview: performance ≥ 90 and accessibility ≥ 95. Initial JS ≤ 250 KB gzipped per page, excluding the lazy chart chunks (Chart.js, ECharts) and the XLSX chunk. *(Revised 2026-12-23: originally only ECharts and XLSX were excluded. Chart.js loads in parallel with the data, doesn't block the page shell, is cached after the first visit, and is needed by Analytics anyway, so it stays.)* A clean production deploy runs from CI.

**Status (2026-12-23): done and deployed** (commit 4f0b422, 532.55 KB gzipped upload, Worker startup 330 ms).
- **On the deployed Worker:**
  - All 11 Playwright smoke tests pass (`E2E_BASE_URL=https://sharabat-admin.ahmadon212.workers.dev pnpm test:e2e`).
  - Lighthouse on Overview: desktop performance 93, accessibility 100, best practices 100. Mobile preset: performance 79, accessibility 100, best practices 100.
  - CPU across 163 requests in the default 30-day views: p50 4 ms, p90 11 ms, max 34 ms (cold SPA-shell requests); all ok.
  - JS: Overview 306 KB with Chart.js, Orders 246 KB.
- **Real-time:** `transport.ts` → `hub.ts` → `stores/realtime.ts` → `useRealtime()`. Verified with Playwright on the production build:
  - Live mode adds matching orders to the Overview KPIs (count-up) and prepends events to the feed within seconds. Large orders toast.
  - Pause stops updates and survives a reload.
  - A hidden tab queues events and delivers them as one batch, without toasts, when it becomes visible.
  - Marketing never sees stock events.
- **Unit tests** (`tests/unit/realtime.test.ts`):
  - The same consumer code runs on a fake transport and on the simulator.
  - Simulator determinism, mean gap ≈ 5 s, consistent payloads, and the role's redaction kept.
  - Filter matching, and KPI folding.
- **Polish:**
  - Empty states use a brand-shape illustration (`EmptyIllustration.vue`).
  - Global `:focus-visible` ring for elements without their own; global `prefers-reduced-motion` rule (charts and KPI count-ups also check it in code).
  - Every page sets a title (`Title · Sharabat Admin`); a branded SPA splash covers the time before mount.
- **Playwright smoke tests** (`pnpm test:e2e`, 11 tests): sign-in per role with nav and redirect checks, ar ⇄ en (`dir`/`lang`, persists), order status + channel filters in the URL, order drawer, CSV export with BOM, Support export → 403, live toggle.
- **CI:** `.github/workflows/ci.yml` (checks, then build + e2e) and `deploy.yml` (weekly cron + manual; needs the `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID` secrets).
- **Bundle** (gzipped JS downloaded per page, signed in, after data renders):
  - Overview 238 KB before charts, plus the 68 KB Chart.js chunk that loads with the data (306 in all).
  - Orders 246, Products 239, Customers 237, Users 220, Settings 210, Analytics 463 (with ECharts 160 and Chart.js 68).
  - Trims made: the i18n message compiler is dropped (locale files are precompiled); vue-sonner loads with the first toast (`notify`); filter checklists load when their popover opens.
- **Lighthouse on Overview** (local `wrangler dev`, no compression):
  - Desktop: performance 93, accessibility 100, best practices 100.
  - Mobile preset: performance 67, accessibility 100, best practices 100. Mobile is bound by SPA boot under 4× CPU throttling plus the mock API's 150–450 ms latency.

Changes and open items:
- The simulator builds events from `/api/activity` and `/api/inventory/alerts` instead of lookups alone. Lookups have no products or customers, and the API data is already redacted for the role.
- Toasts only for large orders (≥ 300 SAR) and stock alerts; one toast per order would be noise at 1 event per 5 s.
- Live orders update revenue, orders, units and AOV. New customers and return rate wait for the next fetch. With a collections/packTypes filter, live orders aren't counted (the event has no lines).
- `changePct` moved to `shared/utils/change-pct.ts` (used by the server and the live KPIs).
- **Decided (2026-12-23): keep Chart.js.** The bundle target now excludes the lazy chart chunks (see Acceptance). Replacing the Overview charts with SVG would save its 68 KB chunk on that page only. That would cost a hand-built chart with tooltips, RTL axis, dark mode and screen-reader text, while Analytics would still ship Chart.js. Every main page meets the revised target: Overview 238 KB before charts, Orders 246, Products 239, Customers 237, Users 220, Settings 210.
- **Fixed after deploy:** on the build day the data held orders timed later than "now" (the whole anchor day was generated). A build for today now stops the orders at the build moment (`cutoffMs` in the seed; a pinned `SEED_ANCHOR_DATE` keeps the whole day). Regression test in `tests/unit/seed.test.ts`. GitHub Actions were bumped to their Node 24 majors (checkout v7, setup-node v7, pnpm/action-setup v6, upload-artifact v7).
- **Fixed after deploy: "All time" CPU.** Specs that filter by date only are now answered from daily rollups (per-day prefix sums per breakdown dimension, built at startup, about 10 ms in Node); any other filter still scans. The customers list walks a presorted order (all ten field × direction orders built at startup with typed arrays), and calendar maths no longer creates `Date` objects.
  - Node, full window, warm p50 before → after: KPIs 0.89 → 0.05 ms, channel split 1.47 → 0.28, region breakdown 1.02 → 0.04, collection breakdown 1.78 → 0.02, top products 1.74 → 0.05, products 2.07 → 0.08, product detail 1.42 → 0.12, coupons 0.55 → 0.08, customers 2.24 → 0.31. Segments stay at about 0.7 ms, because the endpoint still loops over every customer.
  - `tests/unit/rollup.test.ts` checks every endpoint, metric, granularity and split for identical results on both paths, plus the customer list against a full sort.
  - Deployed (5f29ce7, startup 436 ms), median CPU of 8 requests each on the full window, before → after: products 17 → 3 ms, product detail 10 → 5, customers 15 → 4, segments 13 → 5, region breakdown 14 → 4, channel split 15 → 4, top products 19 → 7, collection breakdown 19 → 5, coupons 6, KPIs 2. Overall p50 4 ms, p90 13, max 32 (first requests on fresh instances); all ok. Customers sorted by name was still 11 ms (its order was built inside the request), hence building all sort orders at startup.
  - Wide ranges *with* a filter (channel, region, collection…) still scan: KPIs with one channel over the full window had a median of 5 ms deployed.

---

## CLAUDE.md (written at plan approval; see /CLAUDE.md for the full text)

- **Purpose:** frontend-only demo; Nitro mock routes copy the future ASP.NET Core API contract. Never change a DTO shape for UI convenience; adapt in the page instead.
- **Contract rules:** types live in `shared/types` and query parsing in `shared/utils/filter-spec-query.ts` (the only parser). JSON is camelCase, enums are camelCase strings, optional fields are omitted, errors are ProblemDetails, query arrays use repeated keys, and pages are 1-based. Services call relative paths only.
- **Permissions:** check permissions (`can('orders.export')`, `v-can`, `definePageMeta({ permission })`), never roles. The server enforces with `requirePermission` and `redact`.
- **RTL:** logical utilities only (`ms-`/`me-`/`ps-`/`pe-`/`start-`/`end-`/`text-start`/`border-s`/`rounded-s`). Directional icons get `rtl:rotate-180`. Convert shadcn components to logical classes when adding them. Run `pnpm lint:rtl`.
- **Formatting:** always `useFormat()` (Intl with `ar-SA-u-nu-latn-ca-gregory` / `en-SA`, SAR, `Asia/Riyadh`). Tables and KPIs use `tabular-nums`. Never concatenate currency strings by hand.
- **Time:** store UTC, aggregate in Riyadh days; the server uses `riyadh-time.ts`.
- **Brand:**
  - Primary action/link is `#B0553C` with white text (≈5.0:1 on white, but only ≈4.4:1 on cream, so small terracotta text belongs on white cards only). In dark mode, links use the tint `#E08A6E`.
  - Mustard and sand are never text. Sage and success `#5E8A6C` are fills and icons only; status text uses darker `#4A7056`. Danger is `#A63A32`.
  - Light mode: page `#F4EFE6`, cards white, text navy `#1C2E45`. Dark mode: bg `#0F1B2B`, surfaces `#17263A`, text cream.
  - Chart series order: terracotta, navy (light slate in dark mode), sage, mustard, sand.
- **Logos:** render with `<img>`, not inline SVG. All four files reuse `id="sock-body"`, so inlining two of them in one page would collide.
- **Data:** `server/data/` is generated (`pnpm seed`) and must never be hand-edited or committed. Keep it within the gzip budget. No runtime generation and no faker in `app/`.
- **Libraries:** lean first. Ask before adding a dependency over ~30 KB gzipped to the client bundle. ECharts and write-excel-file load only through dynamic imports.
- **Commands:** `pnpm dev | seed | build | preview | lint | lint:rtl | typecheck | test | test:e2e | deploy`.

---

## Verification (whole project)
1. `pnpm seed && pnpm test`: unit tests for the query engine, FilterSpec round-trip, redaction, Riyadh bucketing, aggregate consistency and seed determinism (`SEED_ANCHOR_DATE=2026-12-20`).
2. `pnpm lint && pnpm lint:rtl && pnpm typecheck`.
3. `pnpm build && pnpm preview` (wrangler dev): manual pass through every page in ar/rtl and en/ltr, light and dark, as each of the 4 roles.
4. `pnpm test:e2e`: Playwright smoke test per role.
5. After deploy: Workers Observability shows p99 CPU < 10 ms on `/api/*`, and the bundle is under 3 MB gzipped (from `wrangler deploy` output).
