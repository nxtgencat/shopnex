// The freshness rules are the contract: catalog may be reused, the shopper's own state may not. Also: no token, no
// request — a cart query with a null token must never reach the network.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { cartQuery, checkoutOptionsQuery, productQuery, productsQuery } from '../src/data/api/queries'
import type { StorefrontClient } from '../src/data/api/client'

const calls: unknown[] = []
const fakeClient = {
  products: {
    list: async (args: unknown) => {
      calls.push(args)
      return { nodes: [], pageInfo: { hasNextPage: false, endCursor: null } }
    },
    getByHandle: async () => ({}),
  },
  cart: { get: async () => ({}) },
  checkout: { options: async () => ({}) },
} as unknown as StorefrontClient

test('catalog reads are reusable for a minute', () => {
  assert.equal(productQuery(fakeClient, 'vase').staleTime, 60_000)
  assert.equal(productsQuery(fakeClient).staleTime, 60_000)
})

test('the cart and checkout are always the server’s answer', () => {
  assert.equal(cartQuery(fakeClient, 'cart_a').staleTime, 0)
  assert.equal(checkoutOptionsQuery(fakeClient, 'cart_a').staleTime, 0)
})

test('no cart token means no cart request', async () => {
  const options = cartQuery(fakeClient, null)
  assert.equal(options.enabled, false)
  const checkout = checkoutOptionsQuery(fakeClient, null)
  assert.equal(checkout.enabled, false)
})

test('an empty filter sends no filter arguments at all', async () => {
  calls.length = 0
  const options = productsQuery(fakeClient)
  await runQuery(options)
  assert.deepEqual(calls[0], { first: 24 })
})

test('a filter reaches the API under its own name', async () => {
  calls.length = 0
  const options = productsQuery(fakeClient, { collection: 'decor', sortKey: 'PRICE', reverse: true, q: 'vase' })
  await runQuery(options)
  assert.deepEqual(calls[0], { first: 24, collection: 'decor', sortKey: 'PRICE', reverse: true, query: 'vase' })
})

// queryFn is a QueryFunction, which may also be a skip symbol; this is the one place a test calls it.
async function runQuery(options: ReturnType<typeof productsQuery>): Promise<void> {
  if (typeof options.queryFn !== 'function') throw new Error('queryFn is not callable')
  await options.queryFn({} as never)
}
