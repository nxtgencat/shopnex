// The guard behind Review Focus #1: an expired customer token clears once, never loops, and never touches the cart.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CUSTOMER_TOKEN_KEY, CART_TOKEN_KEY, customerToken, cartToken, onUnauthorized } from '../src/lib/auth'

const store = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  },
})

test('a 401 clears the customer token and keeps the cart', () => {
  customerToken.set('expired')
  cartToken.set('cart_1')
  assert.equal(onUnauthorized(), true)
  assert.equal(customerToken.get(), null)
  assert.equal(cartToken.get(), 'cart_1')
  assert.equal(store.get(CUSTOMER_TOKEN_KEY), undefined)
  assert.equal(store.get(CART_TOKEN_KEY), 'cart_1')
})

test('a second 401 with no token does nothing, which is what stops a redirect loop', () => {
  assert.equal(onUnauthorized(), false)
  assert.equal(onUnauthorized(), false)
})
