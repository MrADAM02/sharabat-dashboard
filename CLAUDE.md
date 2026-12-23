# Sharabat Admin — CLAUDE.md

Sharabat Admin is a demo admin dashboard for Sharabat (شرابات), a Saudi sock e-commerce brand. It is **frontend only**. Nitro mock routes (`server/api/*`) serve generated data and copy the contract of a future ASP.NET Core API (clean architecture, hosted on Hetzner). When that API exists, it replaces the mock layer by changing `runtimeConfig.public.apiBase`, and **no page code changes**.

The full plan, milestones and acceptance criteria are in [docs/PLAN.md](docs/PLAN.md). Check it before starting a milestone, and tick off acceptance criteria there.

## Stack
- Nuxt (latest stable, `app/` srcDir), TypeScript strict, **`ssr: false`** (SPA; Nitro is only for `/api`)
- Cloudflare **Workers + static assets**: Nitro preset `cloudflare-module`, deployed with `wrangler deploy`. Must stay within the **Free plan**: 10 ms CPU per request, 3 MB gzipped bundle.
- shadcn-vue (Reka UI) + Tailwind v4 (`@tailwindcss/vite`), **`@lucide/vue`** icons (`lucide-vue-next` is deprecated), vue-sonner (always through `notify` from `app/lib/notify.ts`, never `toast` directly, so the library stays out of the entry chunk). Class merging uses shadcn's `cn` package (`import { cn } from 'cn'`), not clsx/tailwind-merge.
- TanStack Table, Chart.js + vue-chartjs, ECharts (core build, **lazy-loaded, Analytics map only**)
- Pinia, VueUse, @nuxtjs/i18n (ar default + en), @nuxtjs/color-mode, @nuxt/fonts
- write-excel-file (dynamic import), @faker-js/faker (**seed script only**)
- pnpm, Node ≥ 22, Vitest, Playwright, @nuxt/eslint
- **TypeScript is pinned to `~6.0`.** The npm `latest` tag is TS 7 (the Go rewrite), and vue-tsc's Volar layer requires `typescript <7`. Don't upgrade until Volar supports it.
- pnpm blocks dependency build scripts. Approved ones are listed under `allowBuilds` in `pnpm-workspace.yaml` (esbuild, workerd); approve new ones with `pnpm approve-builds <pkg>` after checking what they run.

## Commands
| Command | What it does |
|---|---|
| `pnpm dev` | dev server on :3000 (runs `seed --if-missing` first) |
| `pnpm seed` | regenerate `server/data/dataset.js` (`SEED_ANCHOR_DATE=YYYY-MM-DD` to pin the window) |
| `pnpm build` | seed, then production build to `.output/` |
| `pnpm preview` | serve the **existing** `.output/` under `wrangler dev` (workerd, :8787); run `pnpm build` first |
| `pnpm lint` · `pnpm lint:rtl` · `pnpm typecheck` | ESLint · physical-direction class check · vue-tsc |
| `pnpm test` · `pnpm test:e2e` | Vitest unit tests (`tests/unit/`, no Nuxt runtime) · Playwright smoke tests (`tests/e2e/`) against the **existing** `.output/` under wrangler dev on :3060 with no latency; run `pnpm build` first (`E2E_BASE_URL` targets another server) |
| `pnpm deploy` | build + `wrangler deploy` (needs `wrangler login`) |

Before calling work done, run `pnpm lint && pnpm lint:rtl && pnpm typecheck && pnpm test`. `typecheck` also covers `scripts/` and `tests/` (`tsconfig.tools.json`).

## API contract rules (the most important section)
- **DTOs live in `shared/types/`**. They are the contract with the future .NET API. Never change a DTO shape for UI convenience; adapt in the page or a composable instead. If the contract really must change, update `docs/PLAN.md` in the same change.
- JSON follows ASP.NET Core defaults:
  - camelCase properties; enums as **camelCase strings**
  - optional fields are **omitted**, never sent as `null` (unless the type says `| null`)
  - money is a SAR number (VAT-inclusive, 2 dp)
  - timestamps are UTC ISO strings (`IsoDateTime`); calendar dates are Riyadh-local `YYYY-MM-DD` (`IsoDate`)
- Errors are RFC 7807 **ProblemDetails**. Server code throws through `server/utils/problem.ts` (`throw problem(404, …)`, `validationProblem(errors)`), never with ad-hoc shapes; `server/error.ts` sends them as `application/problem+json`. Unknown `/api` routes hit `server/api/[...path].ts` (404).
- Every endpoint takes the **one `FilterSpec`**. Query arrays use repeated keys (`channels=noon&channels=salla`), sort is `sort=field:dir` (repeatable), pages are **1-based**, and `pageSize` is at most 100. Empty array means no restriction.
- **`shared/utils/filter-spec-query.ts` is the only parser and serializer** for FilterSpec. It is used by the URL sync, by the API client and by the server (`getFilterSpec(event)`). Don't parse query params anywhere else.
- Frontend services (`app/services/api/*`) call **relative paths** (`/orders`) through `client.ts`, which adds the base URL, the `X-Demo-Role` header and `Accept-Language` (the server sorts names with a locale collator via `requestLanguage(event)`). Pages and components never call `$fetch`/`useFetch` on API URLs directly.
- Reference data has `LocalizedText { ar, en }`. User-entered data (customer names, addresses) is a plain string.

## Permissions (RBAC)
- Check **permissions, never roles**: `can('orders.export')`, `v-can="'orders.export'"`, `definePageMeta({ permission: 'orders.read' })`. A comparison like `roleId ===` in `app/` is a bug.
- The role → permission map lives only in `shared/utils/permissions.ts`.
- The server is the authority. Every route calls `requirePermission(event, …)`, and responses go through `redact()`:
  - without `finance.view`, cost, margin and profit fields are stripped
  - without `customers.pii`, phone and address are masked and email is dropped
  - `redact()` is for customer and order data; staff e-mails in `/api/users` are not customer PII
- Hiding a button is a UX choice; the API must also refuse.
- Client side:
  - `useAuthStore()` holds the `SessionDto`; `useCan()` gives `can()`.
  - `middleware/auth.global.ts` sends signed-out users to `/login?redirect=…` and checks `definePageMeta({ permission })`. Without the permission, the user lands on the Overview with a toast.
  - `v-can` hides with an inline `display: none !important` and follows role switches. Use `v-if="can(…)"` when the content must not mount or fetch (a tab, a card that calls an endpoint).
- Sessions:
  - Every `/api` route except `/auth/demo-login`, `/auth/logout` and `/lookups` answers 401 without a session.
  - A 401 from the API client clears the session and opens the login page.
  - Signing in (or switching role) bumps `auth.generation`, which is part of the `<NuxtPage>` key, so the page remounts and refetches.

## RTL / i18n
- Arabic is the default locale (`dir="rtl"`); English is LTR. Every UI string goes through i18n, and both `i18n/locales/ar.json` and `en.json` must have every key.
- **Logical Tailwind utilities only**: `ms-`/`me-`/`ps-`/`pe-`/`start-`/`end-`/`text-start`/`text-end`/`border-s`/`border-e`/`rounded-s`/`rounded-e`. Never `ml-`/`mr-`/`pl-`/`pr-`/`left-`/`right-`/`text-left`/`text-right`/`border-l`/`border-r`/`rounded-l`/`rounded-r`. `pnpm lint:rtl` enforces this.
- `components.json` has `"rtl": true`, so `shadcn-vue add` generates mostly logical classes. **Still run `pnpm lint:rtl` after every add** and fix what's left: positioning tied to a `side` prop is often physical. Also translate any hard-coded English strings (sr-only labels, titles) with `$t()`. Some generated components use Base UI-style boolean variants (`data-active:`, `data-horizontal:`) that Reka never sets; Reka uses `data-state`/`data-orientation`, so rewrite them as `data-[state=active]:` / `data-[orientation=horizontal]:` (the tabs needed this).
- Side props:
  - `<Sheet side>` is **logical** here: `start | end | top | bottom`. It was changed from shadcn's `left | right`; keep it that way.
  - `<Sidebar side="left">` means the inline-start side in shadcn's RTL mode. The mobile sheet gets mapped to `start`/`end`.
  - Drawers and sheets open from `end`.
- Direction-dependent icons (chevrons, arrows, "back") get `rtl:rotate-180`, the same convention the shadcn generator uses.
- Locale persistence: the `sharabat_locale` cookie is read **twice**, by the inline head script in `nuxt.config.ts` (sets `lang`/`dir` before first paint) and by `app/plugins/locale-persist.client.ts` (sets the i18n locale before mount). Keep the two in sync. Browser-language detection is deliberately off so Arabic stays the default.
- Charts: `rtl: true` on Chart.js legends and tooltips, and the time x-axis is mirrored in RTL (handled in `app/lib/chart-theme.ts`; don't configure it per chart). Only y values animate, since points sliding in from the left run against time in RTL.

## Formatting & time
- Format **only** through `useFormat()` (Intl): `ar-SA-u-nu-latn-ca-gregory` (Latin digits, Gregorian calendar) and `en-SA`; currency SAR; time zone `Asia/Riyadh`. Never build currency, number or date strings by hand. Bare `ar-SA` would switch to Arabic-Indic digits and the Hijri calendar.
- Tables, KPIs and any column of numbers use `tabular-nums`.
- Store UTC; aggregate by Riyadh day. Riyadh is fixed UTC+3 with no DST. Server-side bucketing uses `shared/utils/riyadh-time.ts` only.

## Brand & design tokens
Use the semantic tokens in `app/assets/css/main.css`; don't scatter hex values through components.

| Token | Light | Dark | Notes |
|---|---|---|---|
| page background | cream `#F4EFE6` | `#0F1B2B` | |
| card / surface | white | `#17263A` | |
| text | navy `#1C2E45` | cream `#F4EFE6` | |
| primary (buttons) | `#B0553C` + white text | same | ≈5.0:1 contrast |
| link / accent text | `#B0553C` **on white cards only** | `#E08A6E` | only ≈4.4:1 on cream, so no small terracotta text on the page background |
| danger | `#A63A32` | | |
| success | fill/icon `#5E8A6C`, text `#4A7056` | | `#5E8A6C` fails AA as small text |

- Terracotta `#C96A4F`, sage `#7A9E86`, mustard `#D9A441` and sand `#B8A994` are **fills, icons and chart colours only**. **Mustard and sand are never text.**
- Chart series order: terracotta, navy, sage, mustard, sand. In dark mode, navy is replaced by a light slate (`#9DB0C8`). Take colours from `app/lib/chart-theme.ts` (in `app/lib`, not `components/`, because Nuxt registers `.ts` files under `components/` as components). Chart.js components register only the parts they use and are used through the `Lazy` prefix (`<LazyTrendLineChart>`), so Chart.js stays out of the entry bundle. KPI sparklines are plain SVG (`<Sparkline>`).
- Fonts: `Outfit, "IBM Plex Sans Arabic", system-ui` in a single stack. Outfit has no Arabic glyphs, so Arabic falls through to Plex automatically. Don't switch fonts per locale. Two settings in `nuxt.config.ts` keep this working; **don't remove either**:
  - `fallbacks: []` on Outfit. Otherwise @nuxt/fonts inserts local "Outfit Fallback: Segoe UI/Arial" faces, which have Arabic glyphs, so Arabic renders in Segoe UI.
  - `global: true` on IBM Plex Sans Arabic. @nuxt/fonts only resolves the *first* family of a `font-family` declaration, so without it Plex gets no `@font-face` at all.
  - To verify which font actually renders, use Chromium's CDP `CSS.getPlatformFontsForNode`. Outfit does have real tabular figures (`tnum`).
- Logos (`public/brand/`): render with `<img>`, **never inline the SVG**. All four files use the same `id="sock-body"` clipPath, so two inlined logos on one page would break each other. Use the `-dark` variants in dark mode.

## Mock data
- `pnpm seed` (`scripts/seed/`) writes one compact module, **`server/data/dataset.js`** (shape in `server/data/format.ts`, the only committed files there besides `pricing.ts` and `dataset.d.ts`). The generated file is gitignored: **never hand-edit or commit it**. Use `server/data/`, not `server/assets/`; Nitro already bundles `server/assets/` as storage, so importing data from there would put it in the bundle twice.
- The fixed faker seed and an 18-month window ending on the build day (or `SEED_ANCHOR_DATE`) mean the same seed and anchor always produce identical data. A test enforces this.
- A build for today (no `SEED_ANCHOR_DATE`) stops the orders at the build moment (`cutoffMs`, also `meta.endMs`/`generatedAt`), so the data never holds orders later than "now", and recent statuses age against the build time. A pinned anchor keeps the whole day, so it stays deterministic.
- The seed fails if the gzipped data is over **1.5 MB**. Keep it under.
- `server/utils/db.ts` hydrates the data (`hydrate.ts`) **once at module scope**; `server/plugins/db.ts` imports it so this happens at Worker startup, not in the first request. Pure server modules (`hydrate`, `orders-query`, `order-dto`, `order-json`, `redact`) import nothing from h3/Nitro so Vitest can test them with a pinned dataset (`tests/unit/fixture.ts`); handler-side helpers (`problem`, `session`, `filter-spec`) use Nitro auto-imports. Request handlers must not parse JSON or loop over the full dataset more than needed. Narrow to the date range by binary search first. Per-request CPU budget is **under 10 ms**.
- No runtime data generation on the server. No faker (or any seed code) imported into `app/`. The client realtime simulator uses its own small seeded PRNG.
- Artificial latency (`server/middleware/02.latency.ts`, 150–450 ms) is wall-clock only; `NUXT_MOCK_LATENCY_MAX=0` turns it off.
- **workerd is 3–10× slower than a Node micro-benchmark**, so measure on the deployed Worker: `wrangler tail sharabat-admin --format json` reports `cpuTime` per request. Baseline per request is ~2 ms. Avoid per-request big strings and JS comparators over the full window: exports copy pre-encoded UTF-8 bytes (`server/utils/order-json.ts`, built through `redact()`), and sorts pack keys into one `Float64Array` sort (orders and customers). Line-level amounts (revenue after the discount share, net, profit) and line product/collection/pack columns are precomputed in `hydrate.ts`. Prefer typed-array loops over objects in aggregations.
- **Daily rollups** (`server/utils/rollup.ts`): per-day prefix sums for each breakdown dimension (total, channel, payment, status, region, city, coupon, segment, collection, pack, product), built at startup. A spec that filters by date only (`onlyDateFilter`) is answered from them in O(keys × buckets), whatever the range; any other filter scans the orders. Both paths must agree exactly (`tests/unit/rollup.test.ts` compares them per endpoint). When adding a filter to `filterOrders`, add it to `onlyDateFilter`; when adding a measure or dimension, add it to the rollups too. Keep the build flat (typed arrays, no per-order closures): it runs cold at Worker startup.
- The customers list walks a presorted order per sort field (`customersSortedBy`; all ten field × direction orders are built at startup, because a cold build inside a request costs several ms on workerd) instead of sorting ~7k customers per request.
- Day-number calendar maths (`dayToIsoDate`, `monthStartDay`) uses integer arithmetic (`shared/utils/civil-date.ts`), not `Date`, which is slow in cold Worker code.
- Nuxt's auto-import scanner can stop reading a server util file after a division followed by a doc comment, silently dropping later exports. After adding exports to `server/utils/`, run `npx nuxi prepare` and check `.nuxt/types/nitro-imports.d.ts`; moving the maths into a small helper fixes it.

## Analytics numbers
- `server/utils/analytics.ts` runs every widget through one accumulator, so KPI, series and breakdown totals agree. A unit test checks KPI = Σ series = Σ channels for several specs. Add new widgets on top of it, not with a separate loop.
- Revenue is the VAT-inclusive total of every order placed in the range; returns show up in `returnRate`. A collections/packTypes filter or a product dimension switches to line level: matching lines after a pro-rata share of the order discount, without shipping.
- `share` and rate values are ratios (0–1); `…Pct` fields are percentages (12.5 = +12.5 %). A comparison is reported only when the whole compare range lies inside the dataset; otherwise `previous`/`changePct` are null and series omit `previous`.
- Granularity defaults to `shared/utils/granularity.ts` (day ≤ 92 days, week ≤ 400, then month), shared with the client.
- Endpoint-specific params (`metric`, `by`, `splitBy`, `limit`) go through `server/utils/query-params.ts` (400 on bad values); FilterSpec still only through `getFilterSpec`.

## Real-time
- `useRealtime()` sits on a `RealtimeTransport` interface (`app/realtime/transport.ts`). Today that's the simulator; later SignalR. Event names (`order.created`, `order.shipped`, `stock.low`) and payloads (`shared/types/realtime.ts`) must match the future hub. Pages only use `useRealtime()`, never a transport directly.
- Layers: `transport.ts` (interface + `createEmitter`) → `hub.ts` (pure core: recent events, live/paused, hidden-tab queue, fan-out; imports only `vue`, unit-tested with a fake transport) → `stores/realtime.ts` (the only place that picks the transport; new hub per sign-in) → `useRealtime()` (`events`, `isLive`, `toggle`, `on(type, handler)` that unsubscribes with the component).
- The simulator builds events from a pool of real API data (`/api/activity`, `/api/inventory/alerts`), which the server has already redacted for the role, so simulated events never carry fields the role can't see. Don't generate payload fields client-side that the server would redact.
- While the tab is hidden, the hub queues events and delivers them as one batch on return (`meta.batched`: no toasts, no per-event animation). The simulator also slows down 6×.
- Toasts and feed items respect permissions: the store drops `stock.low` without `inventory.read`. Toasts (`layout/RealtimeNotifier.vue`) are for large orders (≥ 300 SAR) and stock alerts only.
- Overview KPIs: live orders that match the filters (`app/realtime/live-kpis.ts`) are added to revenue, orders, units and AOV until the next fetch. With a collections/packTypes filter they aren't counted, because the event has no lines. The count-up (`useTransition`) jumps instead of animating when a fetch replaces the base, or with `prefers-reduced-motion`.
- The live/paused choice is in localStorage (`sharabat-live`, default live). E2E tests set it to `false` so toasts don't cover controls.

## Dependencies
- Lean first. **Ask before adding any client dependency over ~30 KB gzipped.** Heavy libraries (ECharts, write-excel-file, a future `@microsoft/signalr`) load only through dynamic `import()` / `defineAsyncComponent`.
- Use what's already here before adding anything: VueUse for browser utilities, Intl for formatting, `@internationalized/date` (comes with the date picker) for calendar maths on the client.

## Code conventions
- Composition API with `<script setup lang="ts">`. No `any` in `shared/` or `server/`.
- Components are auto-imported **by file name without a folder prefix** (`components/layout/AppSidebar.vue` → `<AppSidebar>`), so file names must be unique across folders. `components/ui/` is registered by shadcn-nuxt with no prefix (`<Button>`, `<Sidebar>`). Don't create app components whose names clash with shadcn ones.
- Navigation lives in `app/lib/navigation.ts`, with the required permission next to each item.
- Pinia stores: `filters` (global FilterSpec ↔ URL via `useFilterSync()`), `auth` (session + permissions), `realtime`, `ui` (density → `<html data-density>`, localStorage), `access` (the local, unsaved permission-matrix draft). Filter state that should survive a reload belongs in the URL query, not in local state.
- Default sorts of list endpoints live in `shared/utils/default-sort.ts`, used by the server and as `defaultSort` of `useServerTable()`.
- Pages without global filters set `definePageMeta({ globalFilters: false })` (login, users, settings), so filter sync neither adds the keys there nor forgets them.
- Global filters (`GLOBAL_FILTER_GROUPS` in `filter-spec-query.ts`: range, compare, channels, regions, collections) are still URL query keys. The `filters` store remembers the current page's global keys, and `useFilterSync()` (installed by `plugins/filter-sync.client.ts`) adds them to any navigation whose target doesn't set that group. So a sidebar link to `/orders` keeps the Overview's range. Pages render `<GlobalFilterBar>` (`:compare="false"` where comparison means nothing) and keep page-level filters (status, payment, city, coupon, search) of their own.
- Every data view has loading (skeleton), empty and error (retry) states (`<DataTable>`, `<EmptyState>`, `<ErrorState>`).
- Data loading: services in `app/services/api/*` + `useApiQuery()` (keeps previous data, aborts stale requests). Reference data via `useLookups()` (`label(list, code)`, `text(localized)`). Pages read and write FilterSpec with `useFilterSpec()` (URL is the source of truth; page-owned keys like `?order=` go through `setPageParam`). Server tables use `useServerTable()` + `<DataTable>` (TanStack Table v9, manual sorting/paging).
- Tests: query engine, FilterSpec round-trip, redaction, Riyadh bucketing, cross-widget totals and the realtime hub/simulator get Vitest unit tests in `tests/unit/` (`~` resolves to `app/` there; only import pure `app/` modules). When fixing a bug in any of them, add a test that reproduces it. User flows get a Playwright smoke test in `tests/e2e/`.
- CI (`.github/workflows/ci.yml`): lint, lint:rtl, typecheck, unit tests, then build + e2e. `deploy.yml` deploys weekly (Sunday 00:00 UTC) and on demand, with the `CLOUDFLARE_API_TOKEN` / `CLOUDFLARE_ACCOUNT_ID` repository secrets. Never commit tokens.
- Bundle: Overview/Orders/Products/Customers stay ≤ 250 KB gzipped before charts. Keep popover bodies lazy (`<LazyFilterChecklist>`, `<LazyRangeCalendar>`) and heavy libraries out of the entry chunk. `i18n.bundle.dropMessageCompiler` is on: messages must come from the locale JSON files (precompiled), not runtime strings passed to `t()`.
- `app/spa-loading-template.html` is the splash shown before the SPA mounts (first paint without JS). Keep it tiny and in step with the page background tokens.
