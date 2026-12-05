// The product page's head and structured data: a link preview must show the product, its price and its image, and a
// crawler must be able to read the same facts without JavaScript.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildProductHead } from '../src/lib/seo/head'
import { productJsonLd } from '../src/lib/seo/jsonld'
import type { Product } from '@shopnex/storefront-sdk'

const product = {
  id: '6f0f4e5e-8f43-4f0e-9d6a-0f2a7d2f0d11',
  handle: 'ripple-vase',
  title: 'Ripple Vase',
  description: 'A vase.',
  descriptionHtml: '<p>A vase.</p>',
  vendor: 'Layered',
  productType: 'Décor',
  tags: [],
  availableForSale: true,
  options: [],
  variants: [],
  priceRange: { minVariantPrice: { amountMinor: 149900, currencyCode: 'INR' }, maxVariantPrice: { amountMinor: 149900, currencyCode: 'INR' } },
  compareAtPriceRange: null,
  featuredImage: { url: 'https://cdn.example/x.png', altText: 'A ripple vase' },
  images: [{ url: 'https://cdn.example/x.png', altText: 'A ripple vase' }],
  seo: { title: null, description: null },
  customFields: {},
  createdAt: '2026-01-01T00:00:00.000Z',
  updatedAt: '2026-01-01T00:00:00.000Z',
} as unknown as Product

const shop = { name: 'Layered', currencyCode: 'INR', languageCode: 'en' }
const url = 'https://shop.example/products/ripple-vase'

test('OG image is the product image, not the shop logo', () => {
  const head = buildProductHead(product, shop, url)
  const og = head.meta.find((entry) => 'property' in entry && entry.property === 'og:image')
  assert.equal(og && 'content' in og ? og.content : null, 'https://cdn.example/x.png')
})

test('canonical is absolute', () => {
  const head = buildProductHead(product, shop, url)
  assert.equal(head.links?.find((link) => link.rel === 'canonical')?.href, url)
})

test('price is in the title-adjacent meta', () => {
  const head = buildProductHead(product, shop, url)
  const price = head.meta.find((entry) => 'property' in entry && entry.property === 'product:price:amount')
  assert.match(String(price && 'content' in price ? price.content : ''), /1499/)
})

test('the title is the product title, and a product SEO override wins when set', () => {
  assert.match(String(buildProductHead(product, shop, url).meta.find((entry) => 'title' in entry)?.title), /Ripple Vase/)
  const overridden = { ...product, seo: { title: 'The Ripple Vase, hand-finished', description: 'A short override.' } }
  const head = buildProductHead(overridden, shop, url)
  assert.match(String(head.meta.find((entry) => 'title' in entry)?.title), /hand-finished/)
  assert.equal(
    head.meta.find((entry) => 'name' in entry && entry.name === 'description') &&
      (head.meta.find((entry) => 'name' in entry && entry.name === 'description') as { content: string }).content,
    'A short override.',
  )
})

test('a sold-out product says so in its structured data', () => {
  const soldOut = { ...product, availableForSale: false }
  const ld = productJsonLd(soldOut, shop, url)
  assert.equal(ld.offers.availability, 'https://schema.org/OutOfStock')
  assert.equal(productJsonLd(product, shop, url).offers.availability, 'https://schema.org/InStock')
})

test('the structured data carries price, currency, image and a breadcrumb', () => {
  const ld = productJsonLd(product, shop, url)
  assert.equal(ld.offers.price, '1499.00')
  assert.equal(ld.offers.priceCurrency, 'INR')
  assert.equal(ld.image, 'https://cdn.example/x.png')
  assert.equal(ld['@type'], 'Product')
  const crumbs = productJsonLd.crumbs(product, shop, url)
  assert.equal(crumbs['@type'], 'BreadcrumbList')
  assert.deepEqual(
    crumbs.itemListElement.map((item) => item.name),
    ['Home', 'Shop', 'Ripple Vase'],
  )
})

test('a product with no image declares none rather than an empty string', () => {
  const noImage = { ...product, featuredImage: null, images: [] }
  assert.equal(productJsonLd(noImage, shop, url).image, undefined)
  const head = buildProductHead(noImage, shop, url)
  assert.equal(
    head.meta.find((entry) => 'property' in entry && entry.property === 'og:image'),
    undefined,
  )
})
