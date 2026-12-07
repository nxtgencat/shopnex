// Print the React hydration diff, truncated around the first component it names. React's message is long and the useful part
// (the differing attribute) is at the end.
import { chromium } from '@playwright/test'

const origin = process.env.STOREFRONT_URL ?? 'http://localhost:4321'
const path = process.argv[2] ?? '/'
const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: Number(process.argv[3] ?? 1280), height: 900 } })
let message = ''
page.on('console', (entry) => {
  if (entry.type() === 'error' && entry.text().includes("didn't match") && !message) message = entry.text()
})
await page.goto(origin + path, { waitUntil: 'networkidle' })
await page.waitForTimeout(3000)
if (!message) {
  console.log('no hydration warning')
} else {
  const marker = message.indexOf('...')
  console.log(message.slice(marker >= 0 ? marker : 0).slice(0, 2200))
}
await browser.close()
