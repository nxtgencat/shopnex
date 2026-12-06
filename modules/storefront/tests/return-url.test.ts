// Where a buyer may be sent back after paying. A `returnUrl` from a client is untrusted: accepting an arbitrary one
// would make the checkout an open redirect. A mismatch falls back to the hosted page rather than failing the order — a
// stale setting must not stop a shop selling.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import {
  allowedStorefrontOrigins,
  requestOrigin,
  resolveReturnUrl,
  type ShopWithStorefront,
} from '../src/storefront.return-url'

const shop = (storefrontUrl: string | null) => ({ storefrontUrl }) as ShopWithStorefront

test('a URL on the shop’s storefront origin is honoured as given', () => {
  const resolved = resolveReturnUrl({
    shop: shop('https://layered.example'),
    requested: 'https://layered.example/order-return',
    cartId: 'cart_1',
  })
  assert.deepEqual(resolved, { url: 'https://layered.example/order-return', rejected: null })
})

test('another origin falls back to the hosted confirmation, and says which one was refused', () => {
  const resolved = resolveReturnUrl({
    shop: shop('https://layered.example'),
    requested: 'https://evil.example/steal',
    cartId: 'cart_1',
  })
  assert.equal(resolved.url, 'http://localhost:3000/checkout/cart_1')
  assert.equal(resolved.rejected, 'https://evil.example')
})

test('a lookalike host is not the same origin', () => {
  const resolved = resolveReturnUrl({
    shop: shop('https://layered.example'),
    requested: 'https://layered.example.evil.test/order-return',
    cartId: 'cart_1',
  })
  assert.equal(resolved.rejected, 'https://layered.example.evil.test')
})

test('a path is not constrained: the shop chooses its own confirmation page', () => {
  const resolved = resolveReturnUrl({
    shop: shop('https://layered.example'),
    requested: 'https://layered.example/a/b/c?x=1',
    cartId: 'cart_1',
  })
  assert.deepEqual(resolved, { url: 'https://layered.example/a/b/c?x=1', rejected: null })
})

test('STOREFRONT_URL is an allowed origin even when the saved column holds the admin', () => {
  const previous = process.env.STOREFRONT_URL
  process.env.STOREFRONT_URL = 'http://localhost:4321'
  try {
    const origins = allowedStorefrontOrigins(shop('http://localhost:3000'))
    assert.ok(origins.has('http://localhost:4321'), 'the real storefront is accepted')
    // The saved column is trusted because it is the shop's own configured value, even when it is the admin's origin:
    // the hosted confirmation page is the safe fallback either way, and refusing it would break a shop that hosts
    // its checkout on the API origin on purpose.
    assert.ok(origins.has('http://localhost:3000'))
  } finally {
    if (previous === undefined) delete process.env.STOREFRONT_URL
    else process.env.STOREFRONT_URL = previous
  }
})

test('no return URL means the hosted page, and nothing is refused', () => {
  const resolved = resolveReturnUrl({ shop: shop(null), cartId: 'cart_2' })
  assert.deepEqual(resolved, { url: 'http://localhost:3000/checkout/cart_2', rejected: null })
})

test('a shop with no saved Storefront URL still accepts the origin the request came from', () => {
  // What a headless storefront resolved by publishable key looks like: the column is null because it never passes
  // through withStorefrontUrl, so the request's own origin is the only truth there is.
  const resolved = resolveReturnUrl({
    shop: shop(null),
    requested: 'https://headless.example.net/payment/status',
    cartId: 'cart_3',
    from: 'https://headless.example.net',
  })
  assert.deepEqual(resolved, { url: 'https://headless.example.net/payment/status', rejected: null })
})

test('the request host comes from the proxy headers a deployment sets', () => {
  const headers = new Headers({ 'x-forwarded-host': 'shop.example.com', 'x-forwarded-proto': 'https' })
  assert.equal(requestOrigin(headers), 'https://shop.example.com')
  assert.equal(requestOrigin(new Headers({ host: 'localhost:4321' })), 'http://localhost:4321')
  assert.equal(requestOrigin(new Headers()), null)
})

test('a malformed URL is refused, and its raw text never becomes the log value', () => {
  const resolved = resolveReturnUrl({ shop: shop('https://layered.example'), requested: 'not a url', cartId: 'c' })
  assert.equal(resolved.rejected, null, 'only a parsed origin is worth logging')
  assert.match(resolved.url, /\/checkout\/c$/)
})
