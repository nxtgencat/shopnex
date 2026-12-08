import { test } from 'node:test'
import assert from 'node:assert/strict'
import { queryKeys } from '../src/data/api/query-keys'

test('product keys are stable and include the handle', () => assert.deepEqual(queryKeys.product('vase'), ['product', 'vase']))

test('cart keys include the token so a new cart cannot read the old cache', () =>
  assert.deepEqual(queryKeys.cart('cart_a'), ['cart', 'cart_a']))

test('a signed-out cart is one key, not a key with null in it', () => assert.deepEqual(queryKeys.cart(null), ['cart']))

test('catalog keys keep every filter that changes the page', () => {
  assert.deepEqual(queryKeys.products({ collection: 'decor', sortKey: 'PRICE', q: 'vase', after: 'c1' }), [
    'products',
    { collection: 'decor', sortKey: 'PRICE', q: 'vase', after: 'c1' },
  ])
})

test('checkout options are keyed by cart, rate and address', () => {
  assert.deepEqual(queryKeys.checkoutOptions('cart_a', { shippingRateId: 'r1', countryCode: 'IN', province: 'MH' }), [
    'checkout-options',
    'cart_a',
    { shippingRateId: 'r1', countryCode: 'IN', province: 'MH' },
  ])
})

test('customer and orders are separate so signing out cannot show a stale profile', () => {
  assert.deepEqual(queryKeys.customer(), ['customer'])
  assert.deepEqual(queryKeys.order('o1'), ['order', 'o1'])
})
