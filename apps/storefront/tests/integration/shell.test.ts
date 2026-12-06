// Runs against the built server. The API origin is configuration, exactly as in a deployment; the loader reads it on the
// first request, so it is set before the import.
process.env.SHOPNEX_URL = process.env.SHOPNEX_URL ?? 'http://localhost:3000'

import { test } from 'node:test'
import assert from 'node:assert/strict'
import handler from '../../dist/server/server.js'

async function get(path: string) {
  const res = await handler.fetch(new Request(`http://localhost${path}`))
  return { status: res.status, html: await res.text() }
}

test('the home route renders through the shell', async () => {
  const { status, html } = await get('/')
  assert.equal(status, 200)
  assert.match(html, /<main id="main">/)
})

test('an unknown URL renders the 404 page', async () => {
  const { status, html } = await get('/nope')
  assert.equal(status, 404)
  assert.match(html, /class="title disp out"/)
  assert.match(html, />404</)
})

test('unknown records are real 404s, not empty pages', async () => {
  // Product and page routes get their real loaders in Tasks 11 and 15; until then they are placeholders.
  const { status } = await get('/collections/unknown-handle')
  assert.equal(status, 404)
})

test('standing routes answer', async () => {
  for (const path of ['/shop', '/search', '/cart', '/checkout', '/payment/status', '/account', '/orders/unknown']) {
    const { status } = await get(path)
    assert.ok(status < 500, path)
  }
})
