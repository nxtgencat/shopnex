// The client wiring: the URL it calls, the headers it sends, and the token it carries. Asserted against a fake fetch so
// the real SDK builds the request.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { configureCustomerToken, createApiClient } from '../src/data/api/client'
import { CUSTOMER_TOKEN_HEADER, LANGUAGE_HEADER, PUBLISHABLE_KEY_HEADER } from '@shopnex/storefront-sdk'

process.env.SHOPNEX_URL = 'http://localhost:3000'
process.env.SHOPNEX_PUBLIC_URL = 'https://api.shop.example'
process.env.SHOPNEX_PUBLISHABLE_KEY = 'pk_test'
// The browser bundle only sees VITE_* names; the server sees the plain ones. Both are part of the contract.
process.env.VITE_SHOPNEX_URL = 'http://localhost:3000'
process.env.VITE_SHOPNEX_PUBLIC_URL = 'https://api.shop.example'

function recorder() {
  const calls: { url: string; headers: Headers }[] = []
  const fetchImpl = (async (input: RequestInfo | URL, init?: RequestInit) => {
    const request = new Request(input, init)
    calls.push({ url: request.url, headers: request.headers })
    return new Response(JSON.stringify({
      id: 'default', name: 'Test shop', handle: 'default', currencyCode: 'INR', languageCode: 'en',
      languages: [], seo: { title: null, description: null }, cookieBanner: false, customerAccounts: true, shipToCountries: [], scripts: [],
    }), {
      status: 200,
      headers: { 'content-type': 'application/json' },
    })
  }) as typeof fetch
  return { calls, fetchImpl }
}

test('the server client calls the API origin, not the public one', async () => {
  const { calls, fetchImpl } = recorder()
  const client = createApiClient({ runtime: 'server', fetch: fetchImpl })
  await client.shop.get({})
  assert.equal(calls[0]?.url, 'http://localhost:3000/api/v1/storefront/shop')
  assert.equal(calls[0]?.headers.get(PUBLISHABLE_KEY_HEADER), 'pk_test')
})

test('the browser client calls the public origin and carries the customer token', async () => {
  const { calls, fetchImpl } = recorder()
  configureCustomerToken(() => 'cust_123')
  const client = createApiClient({ runtime: 'browser', fetch: fetchImpl })
  await client.shop.get({})
  assert.equal(calls[0]?.url, 'https://api.shop.example/api/v1/storefront/shop')
  assert.equal(calls[0]?.headers.get(CUSTOMER_TOKEN_HEADER), 'cust_123')
  assert.equal(calls[0]?.headers.get(LANGUAGE_HEADER), null)
})

test('the server client never sends a customer token', async () => {
  const { calls, fetchImpl } = recorder()
  configureCustomerToken(() => 'cust_123')
  const client = createApiClient({ runtime: 'server', fetch: fetchImpl })
  await client.shop.get({})
  assert.equal(calls[0]?.headers.get(CUSTOMER_TOKEN_HEADER), null)
})
