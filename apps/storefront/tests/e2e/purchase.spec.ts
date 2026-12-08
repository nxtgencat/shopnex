// The purchase, end to end, as a guest: home â†’ collection â†’ product â†’ add â†’ drawer â†’ cart â†’ checkout (COD) â†’ placed.
// The cart's edges (out of stock, quantity, removal) and the account are here too; the sign-in code comes from the local
// mail sink, which is where the demo shop's SMTP points.
import { test, expect } from '@playwright/test'

const sink = process.env.SMTP_SINK_URL ?? 'http://127.0.0.1:1026'

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.clear())
})

/**
 * Waits for hydration. The root sets `<html data-hydrated="true">` from an effect, which by definition runs only after
 * React owns the DOM â€” so a test that waits for it can type into a controlled field without losing the value, and a test
 * that does not loses the first keystrokes silently. This is the one signal the page exposes for its own tests.
 */
async function waitForHydration(page: import('@playwright/test').Page): Promise<void> {
  await page.waitForFunction(() => document.documentElement.dataset.hydrated === 'true', undefined, {
    timeout: 30_000,
  })
}

async function addToCart(page: import('@playwright/test').Page, title: string): Promise<void> {
  await waitForHydration(page)
  const drawer = page.getByRole('dialog', { name: 'Cart' })
  await page.getByRole('button', { name: /add to cart/i }).click()
  await expect(drawer).toContainText(title)
}

test('a guest can buy a piece with cash on delivery', async ({ page }) => {
  await page.goto('/shop')
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Shop')

  await page
    .getByRole('link', { name: /Ripple Vase/ })
    .first()
    .click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Ripple Vase')

  // `networkidle` is not enough: the page is interactive only after hydration. The helper retries until the badge changes.
  await addToCart(page, 'Ripple Vase')

  const drawer = page.getByRole('dialog', { name: 'Cart' })
  await expect(drawer).toContainText('Ripple Vase')
  await drawer.getByRole('link', { name: 'View full cart' }).click()

  await expect(page.getByRole('heading', { level: 1 })).toContainText('Your cart')
  await page.getByRole('link', { name: 'Checkout' }).click()
  await waitForHydration(page)

  await page.getByLabel('Email').fill('demo.buyer@example.com')
  await page.getByLabel('Full name').fill('Asha')
  await page.getByLabel('Last name').fill('Rao')
  await page.getByLabel('Address line').fill('12 Puja Lane')
  await page.getByLabel('City').fill('Pune')
  await page.getByLabel('State').fill('Maharashtra')
  await page.getByLabel('PIN code').fill('411001')
  await page.getByLabel('Phone').fill('9876543210')
  await expect(page.getByLabel('Country')).toHaveValue('India')
  await page.getByRole('button', { name: 'Continue to shipping' }).click()

  await expect(page.getByText(/Standard delivery|Express delivery/).first()).toBeVisible()
  await page.getByRole('button', { name: 'Continue to payment' }).click()
  await expect(page.getByText('Cash on delivery')).toBeVisible()

  await page.getByText('Cash on delivery').first().click()
  await page.getByRole('button', { name: 'Place order' }).click()
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+$/, { timeout: 20_000 })
  await expect(page.getByText(/Order placed|Thank you/i).first()).toBeVisible()
})

test('a sold-out piece cannot be added', async ({ page }) => {
  await page.goto('/products/moon-figure')
  await expect(page.getByRole('button', { name: 'Sold out' })).toBeDisabled()
})

test('the cart quantity and removal update the total', async ({ page }) => {
  await page.goto('/products/ripple-vase')
  await addToCart(page, 'Ripple Vase')
  await page.goto('/cart')

  const line = page.locator('.ci').first()
  await expect(line).toContainText('Ripple Vase')
  await line.getByRole('button', { name: 'More' }).click()
  await expect(line.locator('.sm span')).toHaveText('2')
  await line.getByRole('button', { name: /Remove/ }).click()
  await expect(page.getByText('Your cart is empty')).toBeVisible()
})

test('an invalid coupon is refused with a reason, not silently', async ({ page }) => {
  await page.goto('/products/bud-vase')
  await addToCart(page, 'Bud Vase')
  await page.goto('/cart')
  await waitForHydration(page)
  await page.getByLabel('Discount code').first().fill('NOT-A-CODE')
  await page.getByRole('button', { name: 'Apply' }).click()
  await expect(
    page
      .locator('.field-error, .mono')
      .filter({ hasText: /code|not available/i })
      .first(),
  ).toBeVisible()
})

test('the account signs in with an emailed code', async ({ page, request }) => {
  // A fresh address per run: the API rate-limits code requests per email (correctly), so a fixed one would fail on the
  // second test run rather than exercise sign-in.
  const email = `buyer-${Date.now()}@example.com`
  await page.goto('/account')
  await waitForHydration(page)
  await page.getByLabel('Email').fill(email)
  await page.getByRole('button', { name: 'Send code' }).click()

  // The code step appearing is the proof the request went out; the sink's newest message is then this request's code.
  await expect(page.getByLabel('Code')).toBeVisible({ timeout: 15_000 })

  let code: string | null = null
  for (let attempt = 0; attempt < 20 && !code; attempt += 1) {
    const response = await request.get(`${sink}/last-code?to=${email}`)
    if (response.ok()) code = (await response.json()).code
    if (!code) await page.waitForTimeout(500)
  }
  expect(code, 'the mail sink should have received a code').toBeTruthy()

  await page.getByLabel('Code').fill(code as string)
  await page.getByRole('button', { name: 'Sign in', exact: true }).click()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Hi,', { timeout: 20_000 })
  await page.getByLabel('Name', { exact: true }).fill('Asha Rao')
  await page.getByLabel('Phone', { exact: true }).fill('9876543210')
  await page.getByRole('button', { name: 'Save details' }).click()
  await expect(page.getByText('Saved.', { exact: true })).toBeVisible()
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Hi, Asha')
  await page.getByRole('button', { name: 'Sign out' }).click()
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Account')
})

test('the 404 page keeps the design', async ({ page }) => {
  const response = await page.goto('/no-such-page')
  expect(response?.status()).toBe(404)
  await expect(page.locator('h1')).toContainText('404')
})

test('a small screen has no horizontal overflow', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  for (const path of ['/', '/shop', '/products/ripple-vase', '/cart']) {
    await page.goto(path)
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth)
    expect(overflow, path).toBe(false)
  }
})
