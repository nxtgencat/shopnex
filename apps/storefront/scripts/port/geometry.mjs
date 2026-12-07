#!/usr/bin/env node
/**
 * A page-height report: where each top-level section starts and ends, and what the hero's stage actually computes to.
 *
 * A screenshot tells you the hero's title is missing; this tells you why (the stage has zero height, the title is clipped,
 * the section has no min-height). Used while porting a page, and kept because "the page looks empty" is the most common
 * regression when CSS is re-ordered.
 *
 *   node scripts/port/geometry.mjs --page / --selectors "#hero,.hero,.stage,.title,.cats,.grid,.sec,.how,.mq,.ft"
 */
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
const url = args.includes('--reference')
  ? `file:///${path.join(repoRoot, 'temp', 'index.html').replace(/\\/g, '/')}#home`
  : `${process.env.STOREFRONT_URL ?? 'http://localhost:4321'}${pagePath}`
const selectors = value('--selectors', '#hero, .hero, .stage, .title, .count, .hm, .mq, .sec, .cats, .grid, .how, .nl, .ft, .ph, .pg').split(',').map((s) => s.trim())

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width, height: 900 } })
await page.goto(url, { waitUntil: 'domcontentloaded', timeout: 45_000 })
await page.waitForTimeout(2500)

const report = await page.evaluate((selectors) => {
  const out = []
  for (const selector of selectors) {
    const nodes = [...document.querySelectorAll(selector)].slice(0, 3)
    if (nodes.length === 0) {
      out.push({ selector, missing: true })
      continue
    }
    for (const [index, node] of nodes.entries()) {
      const rect = node.getBoundingClientRect()
      const style = getComputedStyle(node)
      out.push({
        selector: nodes.length > 1 ? `${selector}[${index}]` : selector,
        top: Math.round(rect.top + window.scrollY),
        height: Math.round(rect.height),
        width: Math.round(rect.width),
        display: style.display,
        position: style.position,
        minHeight: style.minHeight,
        paddingTop: style.paddingTop,
        paddingBottom: style.paddingBottom,
        overflow: style.overflow,
        fontSize: style.fontSize,
        clipPath: style.clipPath,
        opacity: style.opacity,
        visibility: style.visibility,
        transform: style.transform === 'none' ? 'none' : style.transform.slice(0, 40),
        text: (node.textContent ?? '').trim().replace(/\s+/g, ' ').slice(0, 34),
      })
    }
  }
  return { scrollHeight: document.documentElement.scrollHeight, rows: out }
}, selectors)

await browser.close()

console.log(`document height ${report.scrollHeight}px at ${width}px  (${url})`)
for (const row of report.rows) {
  if (row.missing) {
    console.log(`${row.selector.padEnd(14)} MISSING`)
    continue
  }
  console.log(
    `${row.selector.padEnd(14)} top=${String(row.top).padStart(5)} h=${String(row.height).padStart(5)} w=${String(row.width).padStart(4)} ` +
      `${row.display.padEnd(7)} ${row.position.padEnd(8)} minH=${row.minHeight.padEnd(8)} fs=${row.fontSize.padEnd(7)} ` +
      `ov=${row.overflow.padEnd(7)} op=${row.opacity} vis=${row.visibility} clip=${row.clipPath.slice(0, 26)} "${row.text}"`,
  )
}
