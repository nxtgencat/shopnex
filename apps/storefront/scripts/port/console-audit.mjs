// Diagnostics for the console during the port: what the hydration mismatch actually is, and which inline script the CSP
// refuses. Kept as a script (not a one-off) because both are things to re-check after a dependency or template change.
import { chromium } from '@playwright/test'

const url = process.env.STOREFRONT_URL ?? 'http://localhost:4321'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } })
const messages = []
page.on('console', (message) => {
  if (message.type() === 'error') messages.push(message.text())
})
page.on('pageerror', (error) => messages.push(`pageerror: ${error.message}`))
await page.goto(url, { waitUntil: 'domcontentloaded' })
await page.waitForTimeout(4000)

for (const message of messages) {
  const first = message.split('\n').filter((line) => line.trim()).slice(0, 30)
  console.log('---')
  console.log(first.join('\n').slice(0, 2200))
}
if (messages.length === 0) console.log('no console errors')
await browser.close()
