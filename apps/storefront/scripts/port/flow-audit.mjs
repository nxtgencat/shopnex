// Navigate the app the way a visitor does and print what each step produced. Used to catch a client-side route crash that a
// direct URL load hides.
import { chromium } from '@playwright/test'

const origin = process.env.STOREFRONT_URL ?? 'http://localhost:4321'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
const errors = []
page.on('console', (message) => {
  const text = message.text()
  if (message.type() === 'error' && !text.includes('Content Security Policy')) errors.push(text.slice(0, 260))
})
page.on('pageerror', (error) => errors.push(`PAGEERROR ${error.message.slice(0, 260)}`))

const step = async (label, action) => {
  await action()
  // The design's reveal staggers 90 ms per card over 1.1 s; wait for it to settle rather than for a fixed time, so a click on
  // a tile is never attempted while it is still at partial opacity.
  await page
    .waitForFunction(
      () => {
        const tiles = [...document.querySelectorAll('.tile, .cat')]
        return tiles.every((tile) => Number(getComputedStyle(tile).opacity) > 0.99)
      },
      { timeout: 8000 },
    )
    .catch(() => undefined)
  await page.waitForTimeout(400)
  const state = await page.evaluate(() => ({
    url: location.pathname,
    h1: document.querySelector('.ph .h1, .info h1, .hero .title')?.textContent?.trim().slice(0, 40) ?? null,
    tiles: document.querySelectorAll('.tile').length,
    body: document.body.innerText.replace(/\s+/g, ' ').slice(0, 90),
  }))
  console.log(label.padEnd(16), JSON.stringify(state))
}

await page.goto(origin + '/', { waitUntil: 'networkidle' })
await page.waitForTimeout(1400)
await step('home→collection', () => page.click('.cats .cat'))
await step('collection→pdp', () => page.click('.grid .tile a'))
await step('pdp→add', () => page.click('.info .btn.pri'))
await step('pdp→cart link', () => page.click('a[href="/cart"]').catch(() => page.goto(origin + '/cart')))

console.log('errors:', errors.length > 0 ? errors.slice(0, 4).join('\n        ') : 'none')
await browser.close()
