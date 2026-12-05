// A clean build, with no VITE_* at build time and only process env at run time, must not 500 on any catalog page. This is
// the deployment shape: `.dockerignore` excludes `.env`, so the image's build inlines no storefront URLs.
//
// The test imports the built server, so it runs after `pnpm build`; it sets the env the container sets and asserts the HTML.
process.env.SHOPNEX_URL = process.env.SHOPNEX_URL ?? 'http://localhost:3000'
process.env.SHOPNEX_PUBLIC_URL = process.env.SHOPNEX_PUBLIC_URL ?? 'http://localhost:3000'
process.env.APP_URL = process.env.APP_URL ?? 'http://localhost:4321'

import { test } from 'node:test'
import assert from 'node:assert/strict'
import handler from '../../dist/server/server.js'

async function get(path: string) {
  const response = await handler.fetch(new Request(`http://localhost${path}`))
  return { status: response.status, html: await response.text() }
}

test('the home page renders with no VITE_* at build time', async () => {
  const { status, html } = await get('/')
  assert.equal(status, 200)
  assert.match(html, /<main id="main">/)
  assert.doesNotMatch(html, /SHOPNEX_URL is not set/)
})

test('the shop page renders with no VITE_* at build time', async () => {
  const { status } = await get('/shop')
  assert.equal(status, 200)
})

test('a product page renders its SSR head with no VITE_* at build time', async () => {
  const { status, html } = await get('/products/ripple-vase')
  // 200 when the demo is seeded, 404 on an empty shop — both are a working server, a 500 is not.
  assert.ok(status === 200 || status === 404, `unexpected ${status}`)
  assert.doesNotMatch(html, /SHOPNEX_URL is not set/)
})
