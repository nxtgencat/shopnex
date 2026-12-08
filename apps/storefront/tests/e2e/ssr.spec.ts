// The SSR contract, checked against the running storefront: a crawler and a link preview must see the product's real
// title, price, canonical, OG image and structured data **before any JavaScript runs**.
import { test, expect } from '@playwright/test'

const base = process.env.STOREFRONT_URL ?? 'http://localhost:4321'

test('the home page is server-rendered with the shop name', async ({ request }) => {
  const response = await request.get(`${base}/`)
  expect(response.status()).toBe(200)
  const html = await response.text()
  expect(html).toContain('<main id="main">')
  expect(html).toContain('<meta property="og:site_name" content="Srishti Artlier"')
})

test('the shop page lists real product titles before JS', async ({ request }) => {
  const response = await request.get(`${base}/shop`)
  const html = await response.text()
  expect(response.status()).toBe(200)
  expect(html).toMatch(/Ripple Vase|Wave Bowl|Chibi Ronin/)
})

test('a product page carries title, price, canonical, OG image and JSON-LD before JS', async ({ request }) => {
  const response = await request.get(`${base}/products/ripple-vase`)
  const html = await response.text()
  expect(response.status()).toBe(200)
  expect(html).toMatch(/<title>[^<]*Ripple Vase/)
  expect(html).toContain('product:price:amount')
  expect(html).toContain('product:price:currency')
  expect(html).toContain('content="INR"')
  expect(html).toMatch(/rel="canonical" href="[^"]*\/products\/ripple-vase"/)
  expect(html).toMatch(/property="og:image" content="[^"]+"/)
  expect(html).toContain('application/ld+json')
  expect(html).toContain('"@type":"Product"')
})

test('an unpublished handle is a real 404', async ({ request }) => {
  expect((await request.get(`${base}/products/does-not-exist`)).status()).toBe(404)
  expect((await request.get(`${base}/collections/does-not-exist`)).status()).toBe(404)
})

test('the sitemap lists products and never a cart', async ({ request }) => {
  const response = await request.get(`${base}/sitemap.xml`)
  expect(response.status()).toBe(200)
  expect(response.headers()['content-type']).toContain('xml')
  const xml = await response.text()
  expect(xml).toContain('/products/ripple-vase')
  expect(xml).not.toContain('/cart')
})

test('search is noindex and robots points at the sitemap', async ({ request }) => {
  const search = await (await request.get(`${base}/search?q=vase`)).text()
  expect(search).toContain('name="robots" content="noindex"')
  const robots = await (await request.get(`${base}/robots.txt`)).text()
  expect(robots).toContain('Disallow: /cart')
  expect(robots).toContain('Sitemap:')
})

test('the CSP is present and the page still hydrates', async ({ page }) => {
  const response = await page.goto(`${base}/products/ripple-vase`)
  const csp = response?.headers()['content-security-policy'] ?? ''
  expect(csp).toContain("script-src 'self' 'nonce-")
  expect(csp).toContain("frame-ancestors 'none'")
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Ripple Vase')
  await expect(page.getByRole('button', { name: /add to cart/i })).toBeVisible()
})
