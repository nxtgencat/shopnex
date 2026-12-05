// Runs the built server, so it proves SSR, not just React. TanStack Start renders every page through its fetch
// handler; there is no dist/client/index.html to read.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import handler from '../dist/server/server.js'

const res = await handler.fetch(new Request('http://localhost/'))
const html = await res.text()

test('the shell is server-rendered', () => {
  assert.equal(res.status, 200)
  assert.match(html, /<h1[^>]*>Layered<\/h1>/)
})
