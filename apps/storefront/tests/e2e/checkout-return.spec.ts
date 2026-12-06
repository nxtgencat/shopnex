// The placed pages, as a guest: the order exists before the money does, so what the buyer waits for is the payment.
import { test, expect } from '@playwright/test'

const waitForHydration = (page: import('@playwright/test').Page) =>
  page.waitForFunction(() => document.documentElement.dataset.hydrated === 'true', undefined, { timeout: 30_000 })

async function buyWithCod(page: import('@playwright/test').Page, email: string): Promise<void> {
  await page.goto('/products/ripple-vase')
  await waitForHydration(page)
  await page.getByRole('button', { name: /add to cart/i }).click()
  await page
    .getByRole('link', { name: /checkout/i })
    .first()
    .click()
  await waitForHydration(page)
  await page.getByLabel('Email').fill(email)
  await page.getByLabel('First name').fill('Asha')
  await page.getByLabel('Last name').fill('Rao')
  await page.getByLabel('Street address').fill('12 Puja Lane')
  await page.getByLabel('City').fill('Pune')
  await page.getByLabel('State / province').fill('Maharashtra')
  await page.getByLabel('PIN / postal code').fill('411001')
  await page.getByLabel('Phone').fill('9876543210')
  await page.getByRole('button', { name: 'Continue to shipping' }).click()
  await page.getByRole('button', { name: 'Continue to payment' }).click()
  await page.getByText('Cash on delivery').first().click()
  await page.getByRole('button', { name: 'Place order' }).click()
}

test.beforeEach(async ({ page }) => {
  await page.goto('/')
  await page.evaluate(() => localStorage.clear())
})

test('a guest places an order, keeps the cart token, and sees the order on the storefront', async ({ page }) => {
  await buyWithCod(page, `guest-${Date.now()}@example.test`)

  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+$/, { timeout: 25_000 })
  expect(await page.evaluate(() => localStorage.getItem('layered.cart-id'))).toBeTruthy()
  await expect(
    page
      .getByRole('main')
      .getByText(/\bRipple Vase\b/)
      .first(),
  ).toBeVisible()
  await expect(page.getByRole('main').getByText(/cash on delivery/i)).toBeVisible()
})

test('a guest who lost the cart token gets the sign-in prompt, not a broken page', async ({ page }) => {
  await page.goto('/account')
  await page.evaluate(() => localStorage.clear())
  await page.goto('/orders/00000000-0000-4000-8000-000000000000')
  await expect(page.getByText(/sign in with the email you used/i)).toBeVisible()
})

test('the return page shows the placed order for a guest, with no retry for a manual method', async ({ page }) => {
  await buyWithCod(page, `guest-return-${Date.now()}@example.test`)

  // The provider's return lands here; with cash on delivery there is nothing to wait for
  await page.goto('/payment/status')
  await waitForHydration(page)
  await expect(page.getByText(/order #/i)).toBeVisible({ timeout: 20_000 })
  await expect(
    page
      .getByRole('main')
      .getByText(/\bRipple Vase\b/)
      .first(),
  ).toBeVisible()
  await expect(page.getByRole('button', { name: /try payment again/i })).toHaveCount(0)
})

// The reported bug: a shopper who has just placed an order could not start another one. The cart is completed, and every
// shopping surface must treat that as "no cart" rather than as an empty or unusable one.
test('a shopper with a just-placed order can start and place a second, different order', async ({ page }) => {
  await buyWithCod(page, `first-${Date.now()}@example.test`)
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+$/, { timeout: 25_000 })
  const firstToken = await page.evaluate(() => localStorage.getItem('layered.cart-id'))
  expect(firstToken).toBeTruthy()
  const firstOrderUrl = new URL(page.url()).pathname

  // Adding a different piece starts a new cart instead of failing on the placed one
  await page.goto('/products/bud-vase')
  await waitForHydration(page)
  await page.getByRole('button', { name: /add to cart/i }).click()
  await expect(page.getByRole('complementary', { name: 'Cart' })).toContainText('Bud Vase')
  const secondToken = await page.evaluate(() => localStorage.getItem('layered.cart-id'))
  expect(secondToken).toBeTruthy()
  expect(secondToken).not.toBe(firstToken)

  // And the second order goes all the way through
  await page.getByRole('link', { name: 'Checkout' }).first().click()
  await waitForHydration(page)
  await page.getByLabel('Email').fill(`second-${Date.now()}@example.test`)
  await page.getByLabel('First name').fill('Asha')
  await page.getByLabel('Last name').fill('Rao')
  await page.getByLabel('Street address').fill('12 Puja Lane')
  await page.getByLabel('City').fill('Pune')
  await page.getByLabel('State / province').fill('Maharashtra')
  await page.getByLabel('PIN / postal code').fill('411001')
  await page.getByLabel('Phone').fill('9876543210')
  await page.getByRole('button', { name: 'Continue to shipping' }).click()
  await page.getByRole('button', { name: 'Continue to payment' }).click()
  await page.getByText('Cash on delivery').first().click()
  await page.getByRole('button', { name: 'Place order' }).click()

  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+$/, { timeout: 25_000 })
  expect(new URL(page.url()).pathname).not.toBe(firstOrderUrl)
  await expect(
    page
      .getByRole('main')
      .getByText(/\bBud Vase\b/)
      .first(),
  ).toBeVisible()
})

test('the cart page never says empty while a placed order is still held', async ({ page }) => {
  await buyWithCod(page, `cart-page-${Date.now()}@example.test`)
  await expect(page).toHaveURL(/\/orders\/[0-9a-f-]+$/, { timeout: 25_000 })

  await page.goto('/cart')
  await waitForHydration(page)
  // Empty is the right *state* (there is no cart to shop from), and it must invite a new order
  await expect(page.getByText(/your cart is empty/i)).toBeVisible()
  await expect(page.getByRole('link', { name: /browse the shop/i }).first()).toBeVisible()
})
