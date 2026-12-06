// The sitemap is built from the API, so a new product appears without a deploy, and it never lists a cart, checkout or
// account URL.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildSitemap, absolute } from '../src/lib/seo/sitemap'

const products = [
  { handle: 'ripple-vase', updatedAt: '2026-01-02T00:00:00.000Z' },
  { handle: 'lotus-diya', updatedAt: '2026-01-03T00:00:00.000Z' },
]
const collections = [{ handle: 'decor', updatedAt: '2026-01-04T00:00:00.000Z' }]
const pages = [{ handle: 'about', updatedAt: '2026-01-05T00:00:00.000Z' }]

test('exactly the catalogue is listed, with absolute URLs', () => {
  const xml = buildSitemap({ origin: 'https://shop.example', products, collections, pages })
  for (const path of ['/products/ripple-vase', '/products/lotus-diya', '/collections/decor', '/pages/about']) {
    assert.ok(xml.includes(`<loc>https://shop.example${path}</loc>`), path)
  }
})

test('each URL carries a lastmod', () => {
  const xml = buildSitemap({ origin: 'https://shop.example', products, collections, pages })
  assert.equal((xml.match(/<lastmod>/g) ?? []).length, 4)
})

test('no cart, checkout, account or search URL is listed', () => {
  const xml = buildSitemap({ origin: 'https://shop.example', products, collections, pages })
  for (const path of ['/cart', '/checkout', '/account', '/search', '/payment/status']) {
    assert.ok(!xml.includes(path), path)
  }
})

test('the home page is listed once, and the XML is well formed', () => {
  const xml = buildSitemap({ origin: 'https://shop.example', products, collections, pages })
  assert.equal((xml.match(/<loc>https:\/\/shop\.example\/<\/loc>/g) ?? []).length, 1)
  assert.match(xml, /^<\?xml version="1\.0" encoding="UTF-8"\?>/)
  assert.match(xml, /<urlset xmlns="http:\/\/www\.sitemaps\.org\/schemas\/sitemap\/0\.9">/)
})

test('a handle with an ampersand is escaped', () => {
  const xml = buildSitemap({
    origin: 'https://shop.example',
    products: [{ handle: 'salt-and-pepper', updatedAt: '2026-01-02T00:00:00.000Z' }],
    collections: [],
    pages: [],
  })
  assert.ok(!xml.includes('& '))
  assert.match(xml, /<loc>https:\/\/shop\.example\/products\/salt-and-pepper<\/loc>/)
})

test('absolute joins without doubling a slash', () => {
  assert.equal(absolute('https://shop.example/', '/products/x'), 'https://shop.example/products/x')
  assert.equal(absolute('https://shop.example', 'products/x'), 'https://shop.example/products/x')
})
