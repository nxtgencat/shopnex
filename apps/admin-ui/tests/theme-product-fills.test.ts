// Picking a product in the theme editor fills the slide's fields from the product (the theme's
// declared `fills` map); the computation is pure so the editor wiring stays a one-patch apply.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { productFillValues, type ProductFillInput } from '../src/screens/online-store/themes/[id]/theme-product-fills'

const fills = {
  word: 'titleWord',
  text: 'description',
  piece_url: 'url',
  image: 'image',
} as const

const product: ProductFillInput = {
  slug: 'nataraja-ananda-tandava',
  title: 'Nataraja (Ananda Tandava)',
  descriptionHtml: '<p>Hand-cast <b>bronze</b> &amp; altar piece&nbsp;story</p>',
  vendor: 'Srishti',
  images: [{ url: 'https://img.test/a.jpg' }],
  variants: [{ priceCents: 75000 }, { priceCents: 50000 }],
}

describe('productFillValues', () => {
  test('fills every declared field from the product', () => {
    assert.deepEqual(productFillValues(product, fills, 'INR'), {
      word: 'Nataraja',
      text: 'Hand-cast bronze & altar piece story',
      piece_url: '/products/nataraja-ananda-tandava',
      image: 'https://img.test/a.jpg',
    })
  })

  test('the other sources (full title, vendor, formatted price) still compute for themes that declare them', () => {
    assert.deepEqual(
      productFillValues(product, { finish: 'vendor', piece_name: 'title', piece_price: 'price' }, 'INR'),
      { finish: 'Srishti', piece_name: 'Nataraja (Ananda Tandava)', piece_price: '₹500' },
    )
  })

  test('a long description truncates Liquid-style to 120 chars', () => {
    const long = 'a'.repeat(150)
    const values = productFillValues({ ...product, descriptionHtml: `<p>${long}</p>` }, fills, 'INR')
    assert.equal(values.text, `${'a'.repeat(117)}...`)
    assert.equal((values.text as string).length, 120)
  })

  test('missing product data fills empty strings, so a re-pick clears stale fills', () => {
    const values = productFillValues(
      { ...product, vendor: null, descriptionHtml: null, images: [], variants: [] },
      fills,
      'INR',
    )
    assert.equal(values.text, '')
    assert.equal(values.image, '')
  })
})

describe('productFillValues with a plain-text description', () => {
  test('falls back to the plain description when there is no HTML description', () => {
    const values = productFillValues(
      { ...product, descriptionHtml: null, description: 'Plain description &amp; text' },
      fills,
      'INR',
    )
    assert.equal(values.text, 'Plain description & text')
  })
})
