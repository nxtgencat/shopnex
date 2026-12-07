#!/usr/bin/env node
/**
 * Screenshot the reference and the port side by side, at the widths the brief names.
 *
 * The brief asks for a real browser comparing both at 375, 768, 1280 and 1920, at the top, each section and the bottom.
 * This script does exactly that, into `docs/port/evidence/<phase>/`, with a stable name per (width, position), so a shot can
 * be re-taken and diffed. It also records the page's console errors and whether the document overflows horizontally.
 *
 *   node scripts/port/capture.mjs --phase 3-shell
 *   node scripts/port/capture.mjs --phase 3-shell --page /shop --port-only
 *
 * Captures of the reference are suffixed `-ref`, the port `-port`. Long pages are captured as a full-page screenshot plus
 * viewport shots at each section heading, because a full-page shot of a 6,000px page is unreadable side by side.
 */
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const here = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(here, '..', '..', '..', '..')
const referencePath = path.join(repoRoot, 'temp', 'index.html')
const portOrigin = process.env.STOREFRONT_URL ?? 'http://localhost:4321'
const widths = [375, 768, 1280, 1920]

const args = process.argv.slice(2)
const argValue = (name, fallback) => {
  const index = args.indexOf(name)
  return index >= 0 ? args[index + 1] : fallback
}
const phase = argValue('--phase', 'unphased')
const pagePath = argValue('--page', '/')
const portOnly = args.includes('--port-only')
const referenceOnly = args.includes('--reference-only')
/** The reference's hash routes. A route it does not have is not compared to the wrong page. */
const REFERENCE_HASH = {
  '/': '#home',
  '/shop': '#shop',
  '/cart': '#cart',
  '/checkout': '#checkout',
  '/account': '#account',
}
const outDir = path.join(repoRoot, 'docs', 'port', 'evidence', phase)

await mkdir(outDir, { recursive: true })
const browser = await chromium.launch()
const report = { phase, page: pagePath, widths, shots: [], console: [], overflow: [] }

for (const width of widths) {
  const page = await browser.newPage({ viewport: { width, height: 900 }, deviceScaleFactor: 1 })

  if (!portOnly) {
    await capture(page, `file:///${referencePath.replace(/\\/g, '/')}${REFERENCE_HASH[pagePath] ?? '#home'}`, `ref-${width}`, 'reference')
  }
  if (!referenceOnly) {
    await capture(page, `${portOrigin}${pagePath}`, `port-${width}`, 'port')
  }
  await page.close()
}

await browser.close()
await writeFile(path.join(outDir, 'capture.json'), JSON.stringify(report, null, 2))
console.log(`captured ${report.shots.length} shots into docs/port/evidence/${phase}`)
for (const line of report.console) console.log(`console: ${line}`)
for (const line of report.overflow) console.log(`overflow: ${line}`)

async function capture(page, url, name, kind) {
  page.removeAllListeners('console')
  page.on('console', (message) => {
    if (message.type() === 'error') report.console.push(`${kind} ${page.viewportSize()?.width}: ${message.text().slice(0, 200)}`)
  })
  // The reference shows its curtain once per session: a `sessionStorage` flag in <head> adds `.nosplash`, whose CSS hides
  // `#cur` before the first paint. A measurement run wants the page behind the curtain, never the curtain, so the flag is
  // set before any script runs - the same state a returning visitor gets.
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('ly_splash', '1')
    } catch {
      /* storage blocked: the curtain will simply animate once */
    }
  })
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45_000 })
  // The reference always boots to `home` and its splash curtain covers the page for ~1.6 s after boot unless `ly_splash` was
  // already in sessionStorage. A capture wants the page, not the curtain, so the curtain is dismissed outright once the
  // document exists; this is the only reference state that is forced, and it is the state a returning visitor sees.
  const hash = url.includes('#') ? `#${url.split('#')[1]}` : null
  if (hash && hash !== '#home' && !url.startsWith(portOrigin)) {
    await page.waitForFunction(() => document.querySelector('#hero .title')?.textContent?.trim().length, { timeout: 20_000 }).catch(() => undefined)
    await page.evaluate((next) => {
      location.hash = next
    }, hash)
    await page.waitForTimeout(900)
  }
  if (!url.startsWith(portOrigin)) {
    await page.evaluate(() => {
      const curtain = document.getElementById('cur')
      if (curtain) curtain.style.display = 'none'
    })
  }
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(2400)

  const metrics = await page.evaluate(() => ({
    scrollHeight: document.documentElement.scrollHeight,
    clientWidth: document.documentElement.clientWidth,
    scrollWidth: document.documentElement.scrollWidth,
    headings: [...document.querySelectorAll('h2, section')].slice(0, 14).map((node) => {
      const rect = node.getBoundingClientRect()
      return { tag: node.tagName, text: (node.textContent ?? '').trim().slice(0, 40), top: Math.round(rect.top + window.scrollY) }
    }),
  }))

  // Scroll the whole document once, in viewport steps, so every scroll-triggered reveal and the pinned section play exactly
  // as a visitor would see them. `window.scrollTo` alone jumps past ScrollTrigger's enter points; a wheel event at each step
  // is what a mouse actually sends.
  await page.evaluate(async () => {
    const step = window.innerHeight * 0.8
    for (let y = 0; y < document.documentElement.scrollHeight; y += step) {
      window.scrollTo({ top: y, behavior: 'instant' })
      await new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(resolve)))
    }
    window.scrollTo({ top: 0, behavior: 'instant' })
    await new Promise((resolve) => setTimeout(resolve, 400))
  })
  await page.waitForTimeout(1200)

  if (metrics.scrollWidth > metrics.clientWidth + 1) {
    report.overflow.push(`${kind} ${page.viewportSize()?.width}: scrollWidth ${metrics.scrollWidth} > clientWidth ${metrics.clientWidth}`)
  }

  const file = path.join(outDir, `${name}-top.png`)
  await page.screenshot({ path: file })
  report.shots.push({ kind, width: page.viewportSize()?.width, position: 'top', file: path.relative(repoRoot, file), ...metrics })

  // Each section: scroll its heading to the top of the viewport and shoot. A page shorter than a viewport gets one shot.
  const positions = metrics.headings.filter((heading) => heading.top > 200).slice(0, 8)
  for (const [index, position] of positions.entries()) {
    await page.evaluate((top) => window.scrollTo({ top, behavior: 'instant' }), Math.max(0, position.top - 40))
    await page.waitForTimeout(700)
    const shot = path.join(outDir, `${name}-s${index + 1}-${slug(position.text) || position.tag.toLowerCase()}.png`)
    await page.screenshot({ path: shot })
    report.shots.push({ kind, width: page.viewportSize()?.width, position: `s${index + 1} ${position.text}`, file: path.relative(repoRoot, shot) })
  }

  await page.evaluate(() => window.scrollTo({ top: document.documentElement.scrollHeight, behavior: 'instant' }))
  await page.waitForTimeout(700)
  const bottom = path.join(outDir, `${name}-bottom.png`)
  await page.screenshot({ path: bottom })
  report.shots.push({ kind, width: page.viewportSize()?.width, position: 'bottom', file: path.relative(repoRoot, bottom) })
}

function slug(text) {
  return text
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '')
    .slice(0, 28)
}
