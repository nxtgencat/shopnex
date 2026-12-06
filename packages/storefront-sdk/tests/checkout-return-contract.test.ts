// The published contract: what a storefront client may call, and the paths it maps to. Additive only — a renamed or
// removed procedure breaks every storefront already using it.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { storefrontContract } from '../src/contract'
import { storefrontErrorMap } from '../src/contract'

const cart = storefrontContract.cart as unknown as Record<
  string,
  { '~orpc': { route: { method: string; path: string } } }
>
const checkout = storefrontContract.checkout as unknown as Record<
  string,
  { '~orpc': { route: { method: string; path: string }; input?: unknown } }
>

test('a guest reads a cart order’s status by the cart token', () => {
  const route = cart.checkoutStatus!['~orpc'].route
  assert.deepEqual([route.method, route.path], ['GET', '/storefront/carts/{cartId}/checkout-status'])
})

test('retry is its own procedure: placing an order and retrying its payment are different acts', () => {
  const route = checkout.retry!['~orpc'].route
  assert.deepEqual([route.method, route.path], ['POST', '/storefront/carts/{cartId}/retry-payment'])
})

test('complete accepts a return URL, so a headless checkout can come back to itself', () => {
  // `~orpc.input` is not readable at runtime (oRPC keeps the schema in the type); the published contract exposes the
  // fields through `StorefrontInputs`, so the type is the assertion. This file fails to compile if `returnUrl` goes away.
  type CompleteInput = import('../src/contract').StorefrontInputs['checkout']['complete']
  const acceptsReturnUrl: CompleteInput['returnUrl'] = 'http://localhost:4321/order-return'
  assert.equal(acceptsReturnUrl, 'http://localhost:4321/order-return')
})

test('the new refusals are part of the published error map', () => {
  assert.equal(storefrontErrorMap.CART_NOT_COMPLETED.status, 409)
  assert.equal(storefrontErrorMap.NOT_PAYABLE.status, 409)
})

// The hosted checkout link is pinned where it is built: modules/storefront/tests/buying.test.ts asserts that `toCart`
// returns `${APP_URL}/checkout/{token}`. A test here could only restate it, not check it, so it lives there.
