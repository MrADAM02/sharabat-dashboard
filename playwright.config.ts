// Smoke tests against the production build served by wrangler dev (workerd), the same runtime as the
// deployed Worker. Run `pnpm build` first; `pnpm test:e2e` starts the server unless one is running.
// E2E_BASE_URL points the tests at another server (e.g. the deployed Worker).
import { defineConfig, devices } from '@playwright/test'

const port = 3060
const baseURL = process.env.E2E_BASE_URL ?? `http://127.0.0.1:${port}`

export default defineConfig({
  testDir: 'tests/e2e',
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [['github'], ['list']] : 'list',
  timeout: 45_000,
  use: {
    baseURL,
    viewport: { width: 1440, height: 900 },
    trace: 'retain-on-failure',
  },
  projects: [{ name: 'chromium', use: { ...devices['Desktop Chrome'], viewport: { width: 1440, height: 900 } } }],
  webServer: process.env.E2E_BASE_URL
    ? undefined
    : {
        // No artificial latency in tests.
        command: `pnpm exec wrangler dev --port ${port} --ip 127.0.0.1 --var NUXT_MOCK_LATENCY_MAX:0 --var NUXT_MOCK_LATENCY_MIN:0`,
        url: `${baseURL}/api/lookups`,
        reuseExistingServer: !process.env.CI,
        timeout: 120_000,
        env: { WRANGLER_SEND_METRICS: 'false' },
      },
})
