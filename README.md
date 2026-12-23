<p align="center">
  <picture>
    <source media="(prefers-color-scheme: dark)" srcset="public/brand/sharabat-logo-dark.svg">
    <img src="public/brand/sharabat-logo.svg" alt="Sharabat" height="72">
  </picture>
</p>

# Sharabat Admin

An admin dashboard for **Sharabat (شرابات)**, a Saudi sock e-commerce brand. It is Arabic-first (right-to-left), with English as the second language. It is a **frontend-only demo**. The data comes from Nitro mock routes that already follow the contract of a future ASP.NET Core API, so the real backend can replace them by changing one base URL, with no changes to page code.

**Live demo:** <https://sharabat-admin.ahmadon212.workers.dev>. Pick any of the four demo roles; there are no passwords. All data is generated.

![Overview in Arabic, right-to-left](docs/screenshots/overview-ar.jpg)

## Features

- **Arabic and English, RTL and LTR.** Arabic is the default. Layouts use logical CSS only, so switching language mirrors the whole interface, charts included. Numbers use Latin digits and the Gregorian calendar, money is in SAR, and times are in Riyadh time.
- **Light and dark themes** in the brand palette (cream, navy and terracotta).
- **Global filters in the URL**: date range with presets, comparison period, channels, regions and collections. Every view can be shared or bookmarked, and the filters carry over between pages.
- **Overview**: KPI cards with sparklines and period-over-period change, revenue over time against the previous period, sales by channel, top products, and a live activity feed.
- **Orders**: status tabs with counts, search, filters, server-side sorting and paging, an order detail drawer, and CSV and Excel export.
- **Products and inventory**: catalogue with stock status, stock per SKU and warehouse, and low-stock alerts.
- **Customers**: segments (new, returning, VIP), a cohort retention heatmap, top cities and customer details.
- **Analytics**: a Saudi regions map, channel trends, campaigns and coupons, pack mix and payment mix.
- **Role-based access**: four demo roles (Admin, Store Manager, Marketing, Support). The API enforces permissions and strips fields: cost and margin figures are removed without the finance permission, and customer contact details are masked without the PII permission.
- **Simulated real-time**: new orders, shipments and stock alerts arrive live. The Overview KPIs count them in, and they can be paused. The events use the same names and payloads as a future SignalR hub.
- **Loading, empty and error states** on every data view, keyboard focus rings and `prefers-reduced-motion` support.

## Screenshots

| | |
|---|---|
| ![Overview in English, dark theme](docs/screenshots/overview-en-dark.jpg) | ![Order detail drawer](docs/screenshots/orders-drawer.jpg) |
| Overview in English, dark theme | Order detail drawer (Admin sees cost, profit and full contact details) |
| ![Sales by region map](docs/screenshots/analytics-map.jpg) | ![Customers in Arabic, dark theme](docs/screenshots/customers-ar-dark.jpg) |
| Analytics: sales by Saudi region | Customers: segments, retention cohorts and top cities (Arabic, dark) |
| ![Roles and permissions matrix](docs/screenshots/users-roles.jpg) | ![Sign-in with demo roles](docs/screenshots/login.jpg) |
| Users and Roles: the permission matrix | Sign-in: pick a demo role |

## Tech stack

| Area | Choice |
|---|---|
| Framework | [Nuxt 4](https://nuxt.com) as an SPA (`ssr: false`), TypeScript strict |
| UI | [shadcn-vue](https://www.shadcn-vue.com) (Reka UI), Tailwind CSS v4, Lucide icons, vue-sonner |
| Data views | TanStack Table, Chart.js (vue-chartjs), ECharts (lazy-loaded, map only) |
| State and utilities | Pinia, VueUse, @nuxtjs/i18n, @nuxtjs/color-mode, @nuxt/fonts (Outfit and IBM Plex Sans Arabic) |
| Mock API | Nitro server routes, data generated at build time with @faker-js/faker |
| Hosting | Cloudflare Workers with static assets (`cloudflare-module` preset), Free plan |
| Tooling | pnpm, Vitest, Playwright with axe, ESLint, vue-tsc, GitHub Actions |

## Architecture

```
app/            Nuxt app: pages, components, composables, Pinia stores, API services, realtime
shared/         Code shared by app and server: DTO types (the API contract) and utilities
server/         Nitro mock API: routes, query engine, redaction, startup rollups
scripts/seed/   Deterministic data generator; writes server/data/dataset.js at build time
tests/          Vitest unit tests and Playwright smoke tests
docs/PLAN.md    Full plan, milestones, acceptance criteria and measured results
```

- **The API contract comes first.** The DTOs in `shared/types/` match what the .NET API will return: camelCase JSON, enums as strings, omitted optional fields, and RFC 7807 ProblemDetails errors. Every endpoint takes the same `FilterSpec` query, and one shared module parses and serializes it for the URL, the client and the server.
- **The server is the authority on permissions.** Each route checks a permission and passes its response through a redaction step. The UI hides what a role cannot use, but the API refuses it as well.
- **Generated data is deterministic.** A fixed seed produces about 18k orders and 7k customers over an 18-month window ending on the build day, with Saudi seasonality: Ramadan, Eid, National Day, back-to-school and White Friday. The data is compiled into the Worker and hydrated once at startup.
- **It fits the Workers Free plan** (10 ms CPU per request). Requests narrow to the date range by binary search, and aggregations use typed arrays. Daily rollups built at startup answer date-only analytics queries for any range. The deployed Worker measures a median of about 5 ms CPU per request.
- **Real-time sits behind a transport interface.** Today a seeded simulator implements it. SignalR can replace it later without page changes.

For contributor conventions (RTL rules, formatting, permissions, brand tokens and performance budgets), see [CLAUDE.md](CLAUDE.md). For the full plan and the measured results, see [docs/PLAN.md](docs/PLAN.md).

## Getting started

Requirements: Node.js 22 or later, and pnpm (the version is pinned in `package.json`; run `corepack enable` to use it).

```bash
pnpm install
pnpm dev          # http://localhost:3000; generates the dataset first if it is missing
```

| Command | What it does |
|---|---|
| `pnpm dev` | Start the dev server on port 3000 |
| `pnpm seed` | Regenerate the dataset (`SEED_ANCHOR_DATE=YYYY-MM-DD` pins the window) |
| `pnpm build` | Generate the dataset, then make a production build in `.output/` |
| `pnpm preview` | Serve the existing build under `wrangler dev` (port 8787) |
| `pnpm lint` / `pnpm lint:rtl` / `pnpm typecheck` | ESLint, the check that forbids physical-direction classes, and vue-tsc |
| `pnpm test` | Vitest unit tests |
| `pnpm test:e2e` | Playwright smoke tests against the existing build (run `pnpm build` first) |
| `pnpm deploy` | Build and deploy to Cloudflare with `wrangler deploy` (needs `wrangler login`) |

The mock API adds 150 to 450 ms of artificial latency so that loading states are visible. Set `NUXT_MOCK_LATENCY_MAX=0` to turn it off.

## CI and deployment

- `.github/workflows/ci.yml` runs lint, the RTL check, typecheck and unit tests, then builds and runs the Playwright tests, on every push to `main` and on every pull request.
- `.github/workflows/deploy.yml` deploys every Sunday at 00:00 UTC, so the data window stays current, and can also be run by hand. It needs the repository secrets `CLOUDFLARE_API_TOKEN` and `CLOUDFLARE_ACCOUNT_ID`.

## Status

All six milestones in [docs/PLAN.md](docs/PLAN.md) are complete. Next is the ASP.NET Core API. When it exists, it replaces the mock routes through `runtimeConfig.public.apiBase`.
