// Srishti hero slides: a slide's own fields win over the picked product; the product only fills
// fields still blank (the editor's product picker fills the inputs, then the merchant edits them).
// Rendered from the theme's real hero-stage section with a stub picked product.
import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { SafeHtml } from '../src/core/drops'
import { RENDER, createLiquid, type RenderData, type SectionObject } from '../src/core/liquid'

const product = {
  title: 'Nataraja (Ananda Tandava)',
  description: '<p>Bronze <b>story</b></p>',
  vendor: 'Srishti',
  price_min: 50000,
  url: '/products/nataraja-ananda-tandava',
  featured_image: 'https://img.test/product.jpg',
}

function render(settings: Record<string, unknown>) {
  const liquid = createLiquid('srishti', new URL('../themes/srishti', import.meta.url).pathname)
  const section: SectionObject = {
    id: 'hero',
    type: 'hero-stage',
    settings: {},
    blocks: [
      {
        id: 's1',
        type: 'slide',
        settings,
        shopify_attributes: new SafeHtml('data-block-id="s1"'),
      },
    ],
    block_order: ['s1'],
  }
  const data: RenderData = { sections: () => [], section: () => section }
  return liquid.parseAndRender(
    "{% section 'hero-stage' %}",
    {},
    {
      globals: {
        [RENDER]: data,
        settings: {},
        shop: { name: 'Demo', currency: 'INR' },
      },
    },
  )
}

describe('srishti hero-stage: filled slide fields win over the picked product', () => {
  test('every filled field wins, including the image', async () => {
    const html = await render({
      product,
      word: 'EditedWord',
      text: 'Edited text',
      piece_url: '/products/edited',
      image: 'https://img.test/custom.jpg',
    })
    for (const edited of ['EditedWord', 'Edited text']) {
      assert.match(html, new RegExp(edited))
    }
    assert.match(html, /href="\/products\/edited"/)
    assert.match(html, /src="https:\/\/img\.test\/custom\.jpg"/)
    assert.doesNotMatch(html, /Nataraja/)
    assert.doesNotMatch(html, /Bronze/)
    assert.doesNotMatch(html, /₹500/)
    assert.doesNotMatch(html, /\/products\/nataraja-ananda-tandava/)
    assert.doesNotMatch(html, /img\.test\/product\.jpg/)
  })

  test('blank fields fall back to the picked product', async () => {
    const html = await render({ product })
    // the giant word is the trimmed name; the full name, finish and price are not repeated on the slide
    assert.match(html, /aria-label="Nataraja"/)
    assert.doesNotMatch(html, /Nataraja \(Ananda Tandava\)/)
    assert.doesNotMatch(html, /₹500/)
    assert.match(html, /href="\/products\/nataraja-ananda-tandava"/)
    assert.match(html, /src="https:\/\/img\.test\/product\.jpg"/)
    assert.match(html, /Bronze story/)
  })

  test('mixed: an edited text wins, the rest still falls back', async () => {
    const html = await render({ product, text: 'Only this edited' })
    assert.match(html, /Only this edited/)
    assert.match(html, /aria-label="Nataraja"/)
    assert.match(html, /href="\/products\/nataraja-ananda-tandava"/)
    assert.doesNotMatch(html, /Bronze story/)
  })
})

describe('srishti hero-stage: deleted and sparse products', () => {
  test('a filled slide still renders when its product is gone', async () => {
    const html = await render({
      product: null,
      word: 'KeptWord',
      text: 'Kept text',
      piece_url: '/products/kept',
      image: 'https://img.test/kept.jpg',
    })
    assert.match(html, /KeptWord/)
    assert.match(html, /Kept text/)
    assert.match(html, /src="https:\/\/img\.test\/kept\.jpg"/)
  })

  test('a sparse product (no image, vendor, description or url) renders no broken img or link', async () => {
    const sparse = { title: 'Sparse', description: '', vendor: '', price_min: 100, url: '', featured_image: null }
    const html = await render({ product: sparse })
    assert.match(html, /aria-label="Sparse"/)
    assert.doesNotMatch(html, /<img[^>]*src=""/)
    assert.doesNotMatch(html, /href=""/)
  })
})
