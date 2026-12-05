import { test } from 'node:test'
import assert from 'node:assert/strict'
import { customerToken, cartToken, CUSTOMER_TOKEN_KEY, CART_TOKEN_KEY } from '../src/lib/auth'

const store = new Map<string, string>()
Object.defineProperty(globalThis, 'localStorage', {
  configurable: true,
  value: {
    getItem: (k: string) => store.get(k) ?? null,
    setItem: (k: string, v: string) => void store.set(k, v),
    removeItem: (k: string) => void store.delete(k),
  },
})

test('the storage keys match the SDK convention', () => {
  assert.equal(CUSTOMER_TOKEN_KEY, 'layered.customer-token')
  assert.equal(CART_TOKEN_KEY, 'layered.cart-id')
})

test('tokens round-trip and clear independently', () => {
  customerToken.set('c1')
  cartToken.set('k1')
  assert.equal(customerToken.get(), 'c1')
  assert.equal(cartToken.get(), 'k1')
  customerToken.clear()
  assert.equal(customerToken.get(), null)
  assert.equal(cartToken.get(), 'k1')
})

test('a token set in this tab is readable before a storage event lands', () => {
  customerToken.set('c2')
  assert.equal(customerToken.get(), 'c2')
})

test('storage failure does not throw', () => {
  Object.defineProperty(globalThis, 'localStorage', {
    configurable: true,
    value: {
      getItem() {
        throw new Error('blocked')
      },
      setItem() {
        throw new Error('blocked')
      },
      removeItem() {
        throw new Error('blocked')
      },
    },
  })
  assert.doesNotThrow(() => customerToken.set('x'))
  assert.doesNotThrow(() => customerToken.clear())
  assert.equal(customerToken.get(), null)
})

test('SSR has no storage and still works', () => {
  Object.defineProperty(globalThis, 'localStorage', { configurable: true, value: undefined })
  assert.doesNotThrow(() => customerToken.set('x'))
  assert.equal(cartToken.get(), null)
})
