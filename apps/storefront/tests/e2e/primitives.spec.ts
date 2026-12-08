import { test, expect } from '@playwright/test'

test.use({ reducedMotion: 'reduce' })

async function ready(page: import('@playwright/test').Page, path: string) {
  await page.goto(path)
  await page.waitForFunction(() => document.documentElement.dataset.hydrated === 'true')
}

test('catalog price is selectable with the keyboard and quick view closes from Escape', async ({ page }) => {
  await ready(page, '/shop')
  await page.getByRole('button', { name: /^price/i }).click()
  await expect(page.getByRole('option', { name: /under ₹1,000/i })).toBeVisible()
  await page.keyboard.press('ArrowDown')
  await page.keyboard.press('Enter')
  await expect(page).toHaveURL(/price=u1/)

  await ready(page, '/shop')
  await page.locator('.tile').first().hover()
  await page.locator('.qv').first().click()
  const quickView = page.getByRole('dialog', { name: 'Quick view' })
  await expect(quickView).toBeVisible()
  await expect(quickView.getByRole('button', { name: 'Close', exact: true })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(quickView).toHaveCount(0)
})

test('the mobile filter sheet updates the URL and the cart drawer traps focus', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await ready(page, '/shop')
  await page.getByRole('button', { name: 'Filters', exact: true }).click()
  const filters = page.getByRole('dialog', { name: 'Filters' })
  await filters.getByRole('button', { name: /sort by/i }).click()
  await filters.getByRole('option', { name: 'Newest' }).click()
  await expect(page).toHaveURL(/sort=newest/)
  await expect(filters).toHaveCount(0)

  await ready(page, '/products/ripple-vase')
  await page.getByRole('button', { name: /add to cart/i }).first().click()
  const drawer = page.getByRole('dialog', { name: 'Cart' })
  await expect(drawer.getByText('Ripple Vase')).toBeVisible()
  await expect(drawer.getByRole('button', { name: 'Close cart' })).toBeFocused()
  await page.keyboard.press('Shift+Tab')
  await expect(drawer.getByRole('link', { name: 'View full cart' })).toBeFocused()
  await page.keyboard.press('Escape')
  await expect(drawer).toHaveCount(0)
})

test('navigation marks only the current section and uses labeled menu and account icons', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 })
  await ready(page, '/shop')
  const header = page.locator('header.nav')
  const menu = header.getByRole('button', { name: 'Menu', exact: true })
  await expect(menu.locator('svg')).toBeVisible()
  await menu.click()
  const sections = header.getByRole('navigation', { name: 'Sections' })
  await expect(sections.locator('a.on')).toHaveCount(1)
  await expect(sections.locator('a.on')).toHaveAttribute('href', '/shop')
  await expect(sections.getByRole('link', { name: 'Account' }).locator('svg')).toBeVisible()
  await expect(header.getByRole('button', { name: 'Close menu' }).locator('svg')).toBeVisible()
  await sections.getByRole('link', { name: 'Home', exact: true }).first().click()
  await expect(page).toHaveURL(/\/$/)
  await menu.click()
  await expect(sections.locator('a.on')).toHaveCount(1)
  await expect(sections.locator('a.on')).toHaveAttribute('href', '/')
})

test('the desktop filters accept wheel scrolling while smooth scrolling is active', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 1100, height: 515 })
  await ready(page, '/shop')
  const filters = page.locator('#fl')
  await filters.scrollIntoViewIfNeeded()
  await expect.poll(() => filters.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true)
  await filters.hover()
  await page.mouse.wheel(0, 200)
  await expect.poll(() => filters.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
})

test('the mobile filter sheet scrolls to its bottom on a short screen', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'no-preference' })
  await page.setViewportSize({ width: 390, height: 440 })
  await ready(page, '/shop')
  await page.getByRole('button', { name: 'Filters', exact: true }).click()
  const filters = page.getByRole('dialog', { name: 'Filters' })
  await filters.getByRole('button', { name: /^price/i }).click()
  await expect(filters.getByRole('option', { name: 'Any price' })).toBeVisible()
  const scroller = filters.locator('.filter-sheet-scroll')
  await expect.poll(() => scroller.evaluate((element) => element.scrollHeight > element.clientHeight)).toBe(true)
  await scroller.hover({ position: { x: 15, y: 125 } })
  await page.mouse.wheel(0, 280)
  await expect.poll(() => scroller.evaluate((element) => element.scrollTop)).toBeGreaterThan(0)
  await expect(filters.getByRole('button', { name: 'Show results' })).toBeInViewport()
})

test('each footer marquee group spans the viewport and joins the next without a gap', async ({ page }) => {
  await page.setViewportSize({ width: 1920, height: 900 })
  await ready(page, '/shop')
  const band = page.locator('.mq.alt')
  await expect.poll(() => band.evaluate((element) => {
    const [first, second] = [...element.querySelectorAll('.marquee-group')].map((group) => group.getBoundingClientRect())
    return Boolean(first && second && first.width >= element.clientWidth && Math.abs(first.right - second.left) < 1)
  })).toBe(true)
})
