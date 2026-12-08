// A cart that is gone must not block the shopper: adding to it starts a new one. The API says "gone" in two shapes — a
// missing cart (NOT_FOUND) and a checked-out one (CART_COMPLETED, with no `data`) — and both have to be recognised, or the
// shopper who has just placed an order can never start another.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { isGoneCart } from '../src/features/cart/hooks/use-add-to-cart'

// What @orpc/client actually throws: `{ defined: true, code, status, data }`
const orpcError = (code: string, status: number, data?: unknown) => ({ defined: true, code, status, data })

test('a checked-out cart is gone: the error carries the code at the top level and no data', () => {
  assert.equal(isGoneCart(orpcError('CART_COMPLETED', 409)), true)
})

test('a missing cart is gone', () => {
  assert.equal(isGoneCart(orpcError('NOT_FOUND', 404)), true)
})

test('the domain code inside data is still understood, for the routes that send one', () => {
  assert.equal(isGoneCart(orpcError('BAD_REQUEST', 400, { code: 'CART_NOT_FOUND' })), true)
  assert.equal(isGoneCart(orpcError('BAD_REQUEST', 400, { code: 'CART_COMPLETED' })), true)
})

test('anything that is not a gone cart is a real error the shopper should see', () => {
  assert.equal(isGoneCart(orpcError('OUT_OF_STOCK', 400, { merchandiseId: 'x', available: 0 })), false)
  assert.equal(isGoneCart(orpcError('BAD_REQUEST', 400, { code: 'INVALID_SHIPPING_RATE' })), false)
  assert.equal(isGoneCart(new Error('network')), false)
  assert.equal(isGoneCart(null), false)
})
