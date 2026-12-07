// Which path produces the hydration warning: a direct load of a route, or a client-side navigation into it.
import { chromium } from '@playwright/test'

const origin = process.env.STOREFRONT_URL ?? 'http://localhost:4321'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 375, height: 800 } })

const warnings = []
page.on('console', (entry) => {
  if (entry.type() === 'error' && entry.text().includes("didn't match")) warnings.push(entry.text())
})

const check = async (label, action) => {
  const before = warnings.length
  await action()
  await page.waitForTimeout(2500)
  console.log(label.padEnd(24), warnings.length > before ? 'WARN' : 'clean')
}

await check('direct /shop', () => page.goto(origin + '/shop', { waitUntil: 'load' }))
await check('direct /account', () => page.goto(origin + '/account', { waitUntil: 'load' }))
await check('direct /', () => page.goto(origin + '/', { waitUntil: 'load' }))
await check('home→shop (link)', async () => {
  await page.evaluate(() => document.querySelector('a[href="/shop"]')?.click())
})
await check('shop→product (tile)', async () => {
  await page.evaluate(() => document.querySelector('.grid .tile a')?.click())
})

await browser.close()
