// The whole point of this branch, proved against Cashfree's sandbox: a buyer who pays leaves the storefront for the
// provider's page and comes back to the storefront's own placed page — not the admin's hosted checkout — with the real
// payment state, read by cart token.
//
// Skipped unless the sandbox is connected: it needs the Cashfree app installed and verified for the demo shop (Admin →
// Settings → Payments → Cashfree) and the app's webhook reachable on an https tunnel (CASHFREE_APP_URL). The webhook is
// what settles the order, so without the tunnel the order stays pending and this test would report a false failure.
import { test, expect } from '@playwright/test'

const live = Boolean(process.env.CASHFREE_APP_URL?.startsWith('https://') && process.env.SHOPNEX_URL)

test.skip(!live, 'needs the Cashfree app on an https tunnel and CASHFREE_APP_URL set')

const waitForHydration = (page: import('@playwright/test').Page) =>
  page.waitForFunction(() => document.documentElement.dataset.hydrated === 'true', undefined, { timeout: 30_000 })

test('a real Cashfree sandbox payment returns to the storefront, not the admin', async ({ page }) => {
  await page.goto('/products/ripple-vase')
  await waitForHydration(page)
  await page.getByRole('button', { name: /add to cart/i }).click()
  await page
    .getByRole('link', { name: /checkout/i })
    .first()
    .click()
  await waitForHydration(page)

  await page.getByLabel('Email').fill(`cf-${Date.now()}@example.test`)
  await page.getByLabel('First name').fill('Asha')
  await page.getByLabel('Last name').fill('Rao')
  await page.getByLabel('Street address').fill('12 Puja Lane')
  await page.getByLabel('City').fill('Pune')
  await page.getByLabel('State / province').fill('Maharashtra')
  await page.getByLabel('PIN / postal code').fill('411001')
  await page.getByLabel('Phone').fill('9876543210')
  await page.getByRole('button', { name: 'Continue to shipping' }).click()
  await page.getByRole('button', { name: 'Continue to payment' }).click()
  await page.getByText('Cashfree').first().click()
  await page.getByRole('button', { name: 'Place order' }).click()

  // The provider's own page, then its test wallet (OTP 111000, SUCCESS)
  await page.waitForURL(/sandbox\.cashfree\.com/, { timeout: 60_000 })
  await page.getByText('Test Wallet').first().click()
  await page.waitForURL(/payments-test\.cashfree\.com/, { timeout: 60_000 })
  await page.getByPlaceholder(/OTP/).fill('111000')
  await page.getByText('SUCCESS', { exact: true }).click()
  await page.getByRole('button', { name: 'Submit' }).click()

  // Back on the storefront — its own path, its own design — not http://localhost:3000/checkout/...
  await expect(page).toHaveURL(/localhost:4321\/payment\/status/, { timeout: 120_000 })
  await waitForHydration(page)
  await expect(page.getByText(/order #/i)).toBeVisible({ timeout: 60_000 })

  // The webhook is the truth: the page polls until the order turns paid
  await expect(page.getByText(/paid/i).first()).toBeVisible({ timeout: 120_000 })
})
