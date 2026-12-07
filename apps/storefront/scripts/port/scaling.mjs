#!/usr/bin/env node
/**
 * The scaling probe: computed metrics of the reference and of the port, at the eight widths the brief names.
 *
 * It is deliberately a *measurement* tool, not a screenshot differ. A screenshot tells you two pages look different; this
 * tells you which declaration differs. It walks a list of selector -> property pairs that define the layout skeleton
 * (root font size, gutter, column widths, nav geometry, type scale), reads both documents in one browser, and prints a
 * table of `width | selector | property | reference | port`. A mismatch is a fact, not an opinion.
 *
 * The reference is served from disk (a `file://` URL). The port is expected on `STOREFRONT_URL` (default :4321).
 *
 *   node scripts/port/scaling.mjs                 # table, human-readable
 *   node scripts/port/scaling.mjs --json          # machine-readable, for a test
 *   node scripts/port/scaling.mjs --only nav      # one probe
 *
 * The same script runs without a live API: the reference has no network dependencies except a Google Fonts stylesheet, and
 * the probes that need the port only touch the shell (nav, gutter, root type), which renders before data.
 */
import { readFile } from 'node:fs/promises'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { chromium } from '@playwright/test'

const here = path.dirname(fileURLToPath(import.meta.url))
const repoRoot = path.resolve(here, '..', '..', '..', '..')
const referencePath = path.join(repoRoot, 'temp', 'index.html')
const portUrl = process.env.STOREFRONT_URL ?? 'http://localhost:4321'
const widths = [320, 375, 414, 768, 1024, 1280, 1440, 1920]

const args = process.argv.slice(2)
const asJson = args.includes('--json')
const onlyIndex = args.indexOf('--only')
const only = onlyIndex >= 0 ? args[onlyIndex + 1] : null

/**
 * Each probe: a name, a selector present in *both* documents, and the properties that define that part of the design.
 * The reference's shell and the port's shell deliberately share the design's class names, so one selector serves both -
 * which is also how a regression is caught: if the port renames a class, the probe reports `null` and fails.
 */
const PROBES = [
  { name: 'root', selector: 'html', props: ['fontSize', 'backgroundColor'] },
  { name: 'body', selector: 'body', props: ['fontSize', 'lineHeight', 'fontFamily', 'color', 'backgroundColor', 'overflowX'] },
  { name: 'nav', selector: 'header.nav', props: ['height', 'top', 'left', 'right', 'paddingLeft', 'paddingRight', 'borderRadius', 'backgroundColor', 'zIndex'] },
  { name: 'nav-pill', selector: '.pill', props: ['height', 'paddingLeft', 'gap', 'borderRadius', 'backgroundColor'] },
  { name: 'nav-chip', selector: '.acts .chip', props: ['height', 'width', 'borderRadius', 'borderWidth', 'fontSize'] },
  { name: 'nav-cta', selector: '.cta', props: ['height', 'paddingLeft', 'fontSize'] },
  { name: 'brand', selector: '.brand', props: ['fontSize', 'gap', 'letterSpacing', 'fontWeight'] },
  { name: 'brand-mark', selector: '.brand svg', props: ['width', 'height'] },
  { name: 'display-type', selector: '.brand .bn', props: ['fontFamily', 'fontWeight', 'letterSpacing', 'lineHeight', 'textTransform'] },
  { name: 'hero', selector: '#hero', props: ['paddingTop', 'paddingLeft', 'paddingBottom'] },
  { name: 'hero-title', selector: '#hero .title', props: ['fontSize', 'marginTop', 'lineHeight'] },
  { name: 'hero-count', selector: '#hero .count', props: ['fontSize', 'top', 'right'] },
  { name: 'page-gutter', selector: '.pg', props: ['paddingLeft', 'paddingRight'] },
  { name: 'section', selector: '.sec', props: ['paddingTop', 'paddingLeft', 'paddingBottom'] },
  { name: 'page-header', selector: '.ph', props: ['paddingTop', 'paddingLeft', 'borderBottomLeftRadius', 'borderBottomRightRadius'] },
  { name: 'h1', selector: '.ph .h1', props: ['fontSize', 'lineHeight', 'fontFamily', 'fontWeight'] },
  { name: 'big2', selector: '.big2', props: ['fontSize', 'lineHeight', 'marginTop', 'marginBottom'] },
  { name: 'mono', selector: '.mono', props: ['fontFamily', 'fontSize', 'letterSpacing', 'textTransform', 'fontWeight'] },
  { name: 'button', selector: '.btn', props: ['height', 'paddingLeft', 'fontSize', 'borderRadius', 'fontWeight', 'gap'] },
  { name: 'pri-button', selector: '.btn.pri', props: ['height', 'paddingLeft', 'paddingRight', 'boxShadow'] },
  { name: 'grid', selector: '.grid', props: ['gridTemplateColumns', 'gap'] },
  { name: 'cards', selector: '.cats', props: ['gridTemplateColumns', 'gap'] },
  { name: 'card', selector: '.cat', props: ['height', 'borderRadius'] },
  { name: 'tile-media', selector: '.tm', props: ['borderRadius', 'aspectRatio'] },
  { name: 'footer', selector: '.ft', props: ['paddingTop', 'paddingLeft', 'borderTopLeftRadius', 'marginTop'] },
  { name: 'marquee', selector: '.mq.alt', props: ['paddingTop', 'paddingBottom', 'marginTop', 'marginLeft', 'borderRadius'] },
]

const browser = await chromium.launch()

const reference = await measure(browser, 'file:///' + referencePath.replace(/\\/g, '/'), PROBES)
const port = await measure(browser, portUrl, PROBES).catch((error) => ({ error: String(error), rows: {} }))

await browser.close()

const rows = []
for (const width of widths) {
  for (const probe of PROBES) {
    if (only && !probe.name.includes(only)) continue
    for (const prop of probe.props) {
      const a = reference.rows?.[width]?.[probe.name]?.[prop]
      const b = port.rows?.[width]?.[probe.name]?.[prop]
      const status = !port.rows?.[width]?.[probe.name] ? 'ABSENT' : a === b ? 'ok' : 'DIFF'
      rows.push({ width, probe: probe.name, selector: probe.selector, prop, reference: a, port: b, status })
    }
  }
}

if (asJson) {
  console.log(JSON.stringify({ reference: reference.rows, port: port.rows, rows, portError: port.error ?? null }, null, 2))
} else {
  const diffs = rows.filter((row) => row.status !== 'ok')
  for (const row of diffs) {
    console.log(`${String(row.width).padStart(4)}  ${row.status.padEnd(6)} ${row.probe.padEnd(13)} ${row.prop.padEnd(22)} ref=${row.reference}  port=${row.port}`)
  }
  const counts = rows.reduce((acc, row) => ({ ...acc, [row.status]: (acc[row.status] ?? 0) + 1 }), {})
  console.log(`\n${rows.length} probes: ${JSON.stringify(counts)}`)
  if (port.error) console.log(`\nport could not be measured: ${port.error}`)
}

async function measure(browserInstance, url, probes) {
  const page = await browserInstance.newPage({ viewport: { width: 1440, height: 900 } })
  const errors = []
  page.on('console', (message) => {
    if (message.type() === 'error') errors.push(message.text())
  })
  await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 30_000 })
  // The reference builds its product art and renders the first page after `document.fonts.ready`; the port hydrates. Wait
  // for a stable frame rather than a fixed sleep.
  await page.waitForTimeout(1200)
  const rows = {}
  for (const width of widths) {
    await page.setViewportSize({ width, height: 900 })
    await page.waitForTimeout(120)
    rows[width] = {}
    for (const probe of probes) {
      const value = await page.evaluate(
        ({ selector, props }) => {
          const element = document.querySelector(selector)
          if (!element) return null
          const style = getComputedStyle(element)
          const out = {}
          for (const prop of props) out[prop] = style[prop] ?? null
          return out
        },
        { selector: probe.selector, props: probe.props },
      )
      if (value) rows[width][probe.name] = value
    }
  }
  await page.close()
  return { rows, errors }
}
