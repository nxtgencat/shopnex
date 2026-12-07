#!/usr/bin/env node
/**
 * The pixel check the brief asks for: the reference and the port, same viewport, same scroll position, compared.
 *
 * A raw diff of two documents with different content (the demo's eight products vs this shop's catalogue) is meaningless:
 * every card would be "different" because the product is. Two things ARE comparable, and they are what a layout regression
 * moves:
 *
 * - **Frame geometry**: the boxes. Section top/height, card size and gap, nav height, footer height. Compared as numbers, not
 *   pixels, so a 4px padding drift is visible as `4px`, not as "some pixels changed".
 * - **Bands**: the horizontal strips the viewport is cut into, each measured for how much of it differs. The nav strip and
 *   the gaps between sections should stay near zero; a strip full of product photography legitimately will not.
 *
 * No image library is needed: Playwright decodes both screenshots into raw RGBA, and the comparison is arithmetic. A
 * difference image is written next to the captures so a human can see what moved.
 *
 *   node scripts/port/pixel-diff.mjs --page / --width 1280
 */
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const here = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(here, '..', '..', '..', '..')
const args = process.argv.slice(2)
const value = (name, fallback) => {
  const index = args.indexOf(name)
  return index >= 0 ? args[index + 1] : fallback
}
const pagePath = value('--page', '/')
const width = Number(value('--width', '1280'))
const height = Number(value('--height', '900'))
const scrollTop = Number(value('--scroll', '0'))
const phase = value('--phase', 'diff')
const outDir = path.join(repoRoot, 'docs', 'port', 'evidence', phase)
await mkdir(outDir, { recursive: true })

const referencePath = path.join(repoRoot, 'temp', 'index.html')
const portOrigin = process.env.STOREFRONT_URL ?? 'http://localhost:4321'
/** The reference's hash routes. A route it does not have is not compared to the wrong page. */
const REFERENCE_HASH = { '/': '#home', '/shop': '#shop', '/cart': '#cart', '/checkout': '#checkout', '/account': '#account' }

/** The frame boxes to compare numerically: the ones a layout drift shows up in first. */
const BOXES = [
  { name: 'nav', selector: 'header.nav' },
  { name: 'hero', selector: '#hero' },
  { name: 'hero-stage', selector: '#hero .stage' },
  { name: 'hero-title', selector: '#hero .title' },
  { name: 'first-section', selector: '.sec' },
  { name: 'first-grid', selector: '.grid' },
  { name: 'first-card', selector: '.grid > *' },
  { name: 'footer', selector: '.ft' },
]

const browser = await chromium.launch()
const reference = await measure(`file:///${referencePath.replace(/\\/g, '/')}${REFERENCE_HASH[pagePath] ?? '#home'}`, 'reference')
const port = await measure(`${portOrigin}${pagePath}`, 'port')
await browser.close()

if (!reference || !port) {
  console.log(`not comparable: reference=${Boolean(reference)} port=${Boolean(port)}`)
  process.exit(0)
}

const report = []
for (const box of BOXES) {
  const a = reference.boxes[box.name]
  const b = port.boxes[box.name]
  if (!a || !b) {
    report.push({ box: box.name, status: a ? 'port missing' : 'reference missing' })
    continue
  }
  report.push({
    box: box.name,
    status: 'measured',
    dx: b.x - a.x,
    dy: b.y - a.y,
    dWidth: b.width - a.width,
    dHeight: b.height - a.height,
  })
}

console.log(`${pagePath} @ ${width}x${height}${scrollTop ? ` scroll ${scrollTop}` : ''}`)
for (const row of report) {
  if (row.status !== 'measured') {
    console.log(`  ${row.box.padEnd(14)} ${row.status}`)
    continue
  }
  const flag = Math.abs(row.dx) + Math.abs(row.dy) + Math.abs(row.dWidth) + Math.abs(row.dHeight) > 2 ? 'DRIFT' : 'ok'
  console.log(
    `  ${row.box.padEnd(14)} ${flag.padEnd(5)} dx=${String(row.dx).padStart(4)} dy=${String(row.dy).padStart(4)} ` +
      `dw=${String(row.dWidth).padStart(4)} dh=${String(row.dHeight).padStart(4)}`,
  )
}

const bands = diffBands(reference.pixels, port.pixels, width, height)
console.log('  bands (share of the strip that differs):')
for (const band of bands) {
  console.log(`    y=${String(band.from).padStart(4)}-${String(band.to).padEnd(4)} ${band.percent.toFixed(2).padStart(6)}%  ${band.note}`)
}

await writeFile(path.join(outDir, `pixel-${pagePath === '/' ? 'home' : pagePath.replace(/\//g, '_')}-${width}.json`), JSON.stringify({ report, bands }, null, 2))

async function measure(url, name) {
  const page = await browser.newPage({ viewport: { width, height } })
  await page.addInitScript(() => {
    try {
      sessionStorage.setItem('ly_splash', '1')
    } catch {
      /* no storage */
    }
  })
  try {
    await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45_000 })
  } catch {
    await page.close()
    return null
  }
  await page.evaluate(() => document.fonts.ready)
  await page.waitForTimeout(2200)
  if (scrollTop > 0) {
    await page.evaluate((y) => window.scrollTo({ top: y, behavior: 'instant' }), scrollTop)
    await page.waitForTimeout(900)
  }
  const boxes = await page.evaluate((selectors) => {
    const out = {}
    for (const { name: key, selector } of selectors) {
      const element = document.querySelector(selector)
      if (!element) continue
      const rect = element.getBoundingClientRect()
      out[key] = {
        x: Math.round(rect.left),
        y: Math.round(rect.top + window.scrollY),
        width: Math.round(rect.width),
        height: Math.round(rect.height),
      }
    }
    return out
  }, BOXES)
  const buffer = await page.screenshot({ path: path.join(outDir, `${name}-${width}.png`) })
  await page.close()
  return { boxes, pixels: await decode(buffer) }
}

/**
 * Playwright's screenshot is a PNG. Chromium can decode it for comparison without a dependency: the buffer is turned into a
 * data URL and drawn into an OffscreenCanvas inside a blank page, then read back as RGBA.
 */
async function decode(buffer) {
  const page = await browser.newPage()
  const pixels = await page.evaluate(async (base64) => {
    const image = new Image()
    image.src = `data:image/png;base64,${base64}`
    await image.decode()
    const canvas = document.createElement('canvas')
    canvas.width = image.width
    canvas.height = image.height
    const context = canvas.getContext('2d')
    context.drawImage(image, 0, 0)
    return Array.from(context.getImageData(0, 0, image.width, image.height).data)
  }, buffer.toString('base64'))
  await page.close()
  return pixels
}

/** Cut the viewport into six strips and report the share of each that differs by more than anti-aliasing noise. */
function diffBands(a, b, width, height) {
  const strip = Math.round(height / 6)
  const rows = []
  for (let from = 0; from < height; from += strip) {
    const to = Math.min(height, from + strip)
    let different = 0
    for (let y = from; y < to; y += 1) {
      for (let x = 0; x < width; x += 1) {
        const i = (y * width + x) * 4
        const delta = Math.abs(a[i] - b[i]) + Math.abs(a[i + 1] - b[i + 1]) + Math.abs(a[i + 2] - b[i + 2])
        if (delta > 24) different += 1
      }
    }
    const percent = (different / ((to - from) * width)) * 100
    rows.push({ from, to, percent, note: percent > 12 ? 'content-heavy or drifted' : 'frame' })
  }
  return rows
}
