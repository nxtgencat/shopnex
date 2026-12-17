import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import { test } from 'node:test'
import { applyPreset, defaultDocument, ThemeDefinition } from '@shopnex/storefront-sdk/theme'
import { accountText } from '../src/core/account-text'
import { createLiquid, RENDER, type SectionObject } from '../src/core/liquid'
const dir = new URL('../themes/forma/', import.meta.url)
const theme = ThemeDefinition.parse(JSON.parse(readFileSync(new URL('theme.json', dir), 'utf8')))
test('Forma sample handles match the optional seed', () => {
  const data = JSON.parse(readFileSync(new URL('../../../modules/api/scripts/forma.json', import.meta.url), 'utf8'))
  const handles = new Set(data.products.map((p: { handle: string }) => p.handle))
  const draft = applyPreset(theme, defaultDocument(theme), 'reference')
  for (const section of draft.pages.home!.sections)
    for (const block of section.blocks ?? []) {
      if (block.settings.product_handle) assert.ok(handles.has(block.settings.product_handle))
    }
})
test('Forma hero escapes merchant copy and can render an uploaded image independently of the catalog', async () => {
  const section: SectionObject = {
    id: 'hero',
    type: 'hero',
    block_order: ['photo'],
    settings: { heading: 'A < B', primary_link: '/products' },
    blocks: [
      { id: 'photo', type: 'slide', shopify_attributes: '', settings: { photo: '/custom.webp', caption: 'A & B' } },
    ],
  }
  const liquid = createLiquid('forma', dir.pathname)
  const html = await liquid.parseAndRender(
    "{% sections 'home' %}",
    {},
    { globals: { settings: {}, all_products: {}, [RENDER]: { sections: () => [section] } } },
  )
  assert.match(html, /A &lt; B/)
  assert.match(html, /A &amp; B/)
  assert.match(html, /src="\/custom.webp"/)
})
test('Customer labels accept overrides and fall back to translations when cleared', () => {
  assert.equal(accountText('en', {}, { customer_login_title: 'Welcome' })('customer.login.title'), 'Welcome')
  assert.equal(accountText('en', {}, { customer_login_title: '' })('customer.login.title'), 'Sign in')
})
