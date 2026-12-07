// The nav's real behaviour: which link is current, which routes map to which, and the accessible count. Rendered markup
// is checked in Task 19 against a real browser, where the sliding highlight has geometry to measure.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Menu } from '@shopnex/storefront-sdk'
import { cartLabel, isActiveSection, navItemsFromMenu } from '../src/components/site-header'
import { footerColumns } from '../src/components/site-footer'

const menu = Menu.parse({
  id: '6f0f4e5e-8f43-4f0e-9d6a-0f2a7d2f0d11',
  handle: 'main-menu',
  title: 'Main',
  items: [
    { id: 'a', title: 'Home', type: 'frontpage', url: '/', resourceId: null, handle: null, items: [] },
    { id: 'b', title: 'Shop', type: 'catalog', url: '/collections/all', resourceId: null, handle: null, items: [] },
    { id: 'c', title: 'Décor', type: 'collection', url: '/collections/decor', resourceId: null, handle: 'decor', items: [] },
    { id: 'd', title: 'About', type: 'page', url: '/pages/about', resourceId: null, handle: 'about', items: [] },
    { id: 'e', title: 'Journal', type: 'http', url: 'https://example.com', resourceId: null, handle: null, items: [] },
  ],
})

test('every menu type lands on a real route, never a hash', () => {
  const items = navItemsFromMenu(menu)
  assert.deepEqual(
    items.map((i) => i.to),
    ['/', '/shop', '/collections/decor', '/pages/about', 'https://example.com'],
  )
  assert.equal(items[4]?.external, true)
})

test('an empty menu invents nothing', () => {
  assert.deepEqual(navItemsFromMenu(null), [])
  assert.deepEqual(footerColumns(null), [])
})

test('the current route is the one highlighted', () => {
  // The reference's NAVK map: the home and shop links own whole sections, a page owns its own handle.
  assert.equal(isActiveSection('/', '/'), true)
  assert.equal(isActiveSection('/shop', '/'), false)
  assert.equal(isActiveSection('/shop', '/shop'), true)
  assert.equal(isActiveSection('/products/vase', '/shop'), true)
  assert.equal(isActiveSection('/collections/decor', '/shop'), true)
  assert.equal(isActiveSection('/pages/about', '/pages/about'), true)
  assert.equal(isActiveSection('/pages/about', '/'), false)
  assert.equal(isActiveSection('/shop', 'https://example.com'), false)
})

test('the cart button names its count', () => {
  assert.equal(cartLabel(0), 'Cart (0 items)')
  assert.equal(cartLabel(1), 'Cart (1 item)')
  assert.equal(cartLabel(3), 'Cart (3 items)')
})
