// Build the favicon and share assets from the shop's logo icon: PNG sizes for the browser, an .ico for legacy, and an
// og:image with the wordmark for link previews.
import { chromium } from '@playwright/test'
import { readFileSync, writeFileSync } from 'node:fs'

const root = 'C:/Users/thesu/Space/Dev/shopnex-up'
const icon = readFileSync(`${root}/apps/storefront/public/static/brand/srishti-icon.svg`, 'utf8')
const wordmark = readFileSync(`${root}/apps/storefront/public/static/brand/srishti-wordmark.svg`, 'utf8')

const ROSE = '#A7454F'
const CREAM = '#f5e6df'

const svgAt = (size, background) => `
<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 ${size} ${size}">
  <rect width="${size}" height="${size}" rx="${size * 0.22}" fill="${background}"/>
  <g transform="translate(${size * 0.27} ${size * 0.15}) scale(${(size * 0.7) / 180.25}) translate(-793.25 -167)">
    ${icon.replace(/<\?xml[^>]*\?>/, '').replace(/^[\s\S]*?<svg[^>]*>/, '').replace(/<\/svg>\s*$/, '')}
  </g>
</svg>`

const browser = await chromium.launch()
const page = await browser.newPage({ viewport: { width: 1200, height: 630 } })

/** Render one SVG to PNG bytes at a square size. */
async function png(svg, size) {
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<body style="margin:0;background:transparent">${svg.replace(`width="48"`, `width="${size}"`).replace(`height="48"`, `height="${size}"`)}</body>`)
  await page.waitForTimeout(120)
  return page.screenshot({ omitBackground: true, clip: { x: 0, y: 0, width: size, height: size } })
}

// The mark is rose on cream: it reads on both a light and a dark tab bar, which a transparent glyph does not.
const base = svgAt(48, CREAM)
for (const size of [16, 32, 48, 180, 192, 512]) {
  const body = base.replace(/width="48" height="48" viewBox="0 0 48 48"/, `width="${size}" height="${size}" viewBox="0 0 48 48"`)
  await page.setViewportSize({ width: size, height: size })
  await page.setContent(`<body style="margin:0;background:transparent">${body}</body>`)
  await page.waitForTimeout(120)
  const buffer = await page.screenshot({ omitBackground: true })
  writeFileSync(`${root}/apps/storefront/public/static/brand/favicon-${size}.png`, buffer)
  console.log('favicon', size, buffer.length, 'bytes')
}

// apple-touch-icon wants an opaque square.
const opaque = base
  .replace('background:transparent', '')
await page.setViewportSize({ width: 180, height: 180 })
await page.setContent(`<body style="margin:0">${opaque.replace(/width="48" height="48" viewBox="0 0 48 48"/, 'width="180" height="180" viewBox="0 0 48 48"')}</body>`)
await page.waitForTimeout(120)
writeFileSync(`${root}/apps/storefront/public/static/brand/apple-touch-icon.png`, await page.screenshot())
console.log('apple-touch-icon written')

// The social card: the wordmark on the design's cream, with the accent rule under it.
await page.setViewportSize({ width: 1200, height: 630 })
await page.setContent(`
  <body style="margin:0;background:${CREAM};display:grid;place-items:center;width:1200px;height:630px;position:relative">
    <div style="width:620px">${wordmark.replace(/width="1200" height="642"/, 'width="620"')}</div>
    <div style="position:absolute;left:0;right:0;bottom:0;height:10px;background:${ROSE}"></div>
  </body>`)
await page.waitForTimeout(200)
writeFileSync(`${root}/apps/storefront/public/static/brand/og-image.png`, await page.screenshot())
console.log('og-image written')

await browser.close()
