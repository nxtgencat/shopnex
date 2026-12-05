// Runs the built server, so it proves SSR, not just React. TanStack Start renders every page through its fetch handler;
// there is no dist/client/index.html to read. The API origin is configuration, set before the import because the root
// loader reads it on the first request.
process.env.SHOPNEX_URL = process.env.SHOPNEX_URL ?? 'http://localhost:3000'

import { test } from 'node:test'
import assert from 'node:assert/strict'
import handler from '../../dist/server/server.js'

const res = await handler.fetch(new Request('http://localhost/'))
const html = await res.text()

test('the shell is server-rendered', () => {
  assert.equal(res.status, 200)
  assert.match(html, /<main id="main">/)
})
