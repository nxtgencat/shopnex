// Confirm the reveal still plays on a client-side navigation (it must not have been disabled along with the hydration pass).
import { chromium } from '@playwright/test'

const origin = process.env.STOREFRONT_URL ?? 'http://localhost:4321'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
await page.goto(origin + '/', { waitUntil: 'networkidle' })
await page.waitForTimeout(1400)
await page.evaluate(() => {
  const link = [...document.querySelectorAll('a')].find((anchor) => anchor.getAttribute('href') === '/shop')
  link?.click()
})
await page.waitForTimeout(450)
const during = await page.evaluate(() =>
  [...document.querySelectorAll('.grid .tile')].slice(0, 3).map((tile) => Number(getComputedStyle(tile).opacity).toFixed(2)).join(' '),
)
await page.waitForTimeout(2400)
const settled = await page.evaluate(() =>
  [...document.querySelectorAll('.grid .tile')].slice(0, 3).map((tile) => Number(getComputedStyle(tile).opacity).toFixed(2)).join(' '),
)
console.log('during navigation:', during)
console.log('settled          :', settled)
await browser.close()
