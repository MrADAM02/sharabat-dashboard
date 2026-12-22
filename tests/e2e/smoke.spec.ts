// Smoke tests: sign in as each role, switch language, filter orders, open the order drawer, export.
import { expect, type Page, test } from '@playwright/test'

type Role = 'Admin' | 'Store Manager' | 'Marketing' | 'Support'

test.beforeEach(async ({ page, context, baseURL }) => {
  // English UI for stable selectors (the Arabic default is covered by the language test), and live
  // updates paused so toasts don't cover controls.
  await context.addCookies([{ name: 'sharabat_locale', value: 'en', url: baseURL! }])
  await page.addInitScript(() => localStorage.setItem('sharabat-live', 'false'))
})

async function signIn(page: Page, role: Role, path = '/') {
  await page.goto(path)
  await expect(page).toHaveURL(/\/login/)
  await page.getByRole('button', { name: new RegExp(`^Continue as ${role}`) }).click()
  await expect(page.locator('#main h1')).toBeVisible()
}

const nav = (page: Page) => page.getByRole('navigation', { name: 'Main navigation' })

test.describe('sign-in per role', () => {
  const cases: { role: Role, analytics: boolean, users: boolean }[] = [
    { role: 'Admin', analytics: true, users: true },
    { role: 'Store Manager', analytics: true, users: true },
    { role: 'Marketing', analytics: true, users: false },
    { role: 'Support', analytics: false, users: false },
  ]
  for (const { role, analytics, users } of cases) {
    test(role, async ({ page }) => {
      await signIn(page, role)
      await expect(page.locator('#main h1')).toHaveText('Overview')
      await expect(page.getByRole('button', { name: /Role/ })).toContainText(role)
      await expect(nav(page).getByRole('link', { name: 'Orders' })).toBeVisible()
      await expect(nav(page).getByRole('link', { name: 'Analytics' })).toHaveCount(analytics ? 1 : 0)
      await expect(nav(page).getByRole('link', { name: 'Users & Roles' })).toHaveCount(users ? 1 : 0)
      if (!analytics) {
        // A page the role can't open sends it back to the Overview.
        await page.goto('/analytics')
        await expect(page).toHaveURL(u => u.pathname === '/')
      }
    })
  }

  test('returns to the requested page after sign-in', async ({ page }) => {
    await signIn(page, 'Admin', '/customers')
    await expect(page).toHaveURL(/\/customers/)
  })
})

test('switches between Arabic (RTL) and English (LTR)', async ({ page, context, baseURL }) => {
  await context.clearCookies()
  await context.addCookies([{ name: 'sharabat_locale', value: 'ar', url: baseURL! }])
  await page.goto('/login')
  const html = page.locator('html')
  await expect(html).toHaveAttribute('dir', 'rtl')
  await expect(html).toHaveAttribute('lang', 'ar-SA')
  await page.getByRole('button', { name: /مدير النظام/ }).click()
  await expect(page.locator('#main h1')).toHaveText('نظرة عامة')
  await page.getByRole('button', { name: 'English' }).click()
  await expect(html).toHaveAttribute('dir', 'ltr')
  await expect(html).toHaveAttribute('lang', 'en-SA')
  await expect(page.locator('#main h1')).toHaveText('Overview')
  // The choice survives a reload.
  await page.reload()
  await expect(html).toHaveAttribute('dir', 'ltr')
})

test.describe('orders', () => {
  test.beforeEach(async ({ page }) => {
    await signIn(page, 'Admin', '/orders')
    await expect(page.locator('#main tbody tr[tabindex="0"]').first()).toBeVisible()
  })

  test('filters by status and channel, kept in the URL', async ({ page }) => {
    await page.getByRole('tab', { name: /Delivered/ }).click()
    await expect(page).toHaveURL(/statuses=delivered/)
    await page.getByRole('button', { name: 'Channels' }).click()
    await page.getByRole('option', { name: 'Noon' }).click()
    await page.keyboard.press('Escape')
    await expect(page).toHaveURL(/channels=noon/)
    const rows = page.locator('#main tbody tr')
    await expect(rows.first()).toBeVisible()
    await expect(rows.first()).toContainText('Noon')
    await expect(rows.first()).toContainText('Delivered')
    // A reload restores the same view.
    await page.reload()
    await expect(page.getByRole('tab', { name: /Delivered/ })).toHaveAttribute('aria-selected', 'true')
  })

  test('opens the order drawer', async ({ page }) => {
    const first = page.locator('#main tbody tr[tabindex="0"]').first()
    const number = (await first.locator('td').first().textContent())!.trim()
    await first.click()
    const drawer = page.getByRole('dialog')
    await expect(drawer).toBeVisible()
    await expect(drawer).toContainText(number)
    await expect(page).toHaveURL(/order=/)
    await page.keyboard.press('Escape')
    await expect(drawer).toBeHidden()
    await expect(page).not.toHaveURL(/order=/)
  })

  test('exports CSV with a BOM for Excel', async ({ page }) => {
    await page.getByRole('button', { name: 'Export' }).click()
    const download = page.waitForEvent('download')
    await page.getByRole('menuitem', { name: 'CSV file' }).click()
    const file = await download
    expect(file.suggestedFilename()).toMatch(/\.csv$/)
    const stream = await file.createReadStream()
    const chunks: Buffer[] = []
    for await (const chunk of stream) chunks.push(chunk as Buffer)
    const bytes = Buffer.concat(chunks)
    expect([...bytes.subarray(0, 3)]).toEqual([0xEF, 0xBB, 0xBF])
    expect(bytes.toString('utf8').split('\n').length).toBeGreaterThan(2)
  })
})

test('support has no export and the API refuses it', async ({ page }) => {
  await signIn(page, 'Support', '/orders')
  await expect(page.locator('#main tbody tr[tabindex="0"]').first()).toBeVisible()
  await expect(page.getByRole('button', { name: 'Export' })).toBeHidden()
  const response = await page.request.get('/api/orders/export')
  expect(response.status()).toBe(403)
  expect(response.headers()['content-type']).toContain('application/problem+json')
})

test('live toggle pauses and resumes updates', async ({ page }) => {
  await signIn(page, 'Admin')
  const toggle = page.getByTestId('live-toggle')
  await expect(toggle).toHaveAttribute('aria-pressed', 'false')
  await toggle.click()
  await expect(toggle).toHaveAttribute('aria-pressed', 'true')
  await expect(toggle).toContainText('Live')
})
