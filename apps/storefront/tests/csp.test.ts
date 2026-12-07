// The storefront's Content-Security-Policy. Hydration must run on a nonce (not unsafe-inline), a merchant script may only
// be allow-listed by origin, and the storefront must not be frameable.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { buildCsp } from '../src/server/csp'
import { stampNonce } from '../src/start'

test('hydration runs on a nonce, not unsafe-inline', () => {
  const csp = buildCsp({ nonce: 'abc123', scripts: [] })
  assert.match(csp, /script-src 'self' 'nonce-abc123'/)
  assert.doesNotMatch(csp, /script-src[^;]*'unsafe-inline'/)
})

test('merchant scripts are allowlisted by origin only', () => {
  const csp = buildCsp({ nonce: 'n', scripts: ['https://reviews.example/widget.js'] })
  assert.match(csp, /script-src[^;]*https:\/\/reviews\.example/)
  assert.doesNotMatch(csp, /widget\.js/)
})

test('the storefront cannot be framed', () => {
  assert.match(buildCsp({ nonce: 'n', scripts: [] }), /frame-ancestors 'none'/)
})

test('images may come from the API media host and data:', () => {
  const csp = buildCsp({ nonce: 'n', scripts: [], apiOrigins: ['http://localhost:3000'] })
  const img = /img-src ([^;]+)/.exec(csp)?.[1] ?? ''
  for (const source of ["'self'", 'https:', 'data:', 'http://localhost:3000']) assert.ok(img.includes(source), source)
})

test('connect-src names the API origin', () => {
  assert.match(
    buildCsp({ nonce: 'n', scripts: [], apiOrigins: ['https://api.shop.example'] }),
    /connect-src[^;]*https:\/\/api\.shop\.example/,
  )
})

test('every named API origin is allowed, for a storefront and API on separate hosts', () => {
  const csp = buildCsp({ nonce: 'n', scripts: [], apiOrigins: ['https://shop.example', 'https://api.shop.example'] })
  const img = /img-src ([^;]+)/.exec(csp)?.[1] ?? ''
  assert.ok(img.includes('https://shop.example'))
  assert.ok(img.includes('https://api.shop.example'))
})

test('style-src allows inline because the design sets inline custom properties', () => {
  assert.match(buildCsp({ nonce: 'n', scripts: [] }), /style-src 'self' 'unsafe-inline'/)
})

test('object-src and base-uri are locked down', () => {
  const csp = buildCsp({ nonce: 'n', scripts: [] })
  assert.match(csp, /object-src 'none'/)
  assert.match(csp, /base-uri 'self'/)
})

test('the document’s inline scripts get the nonce, external ones do not', () => {
  const html =
    '<script>window.__x=1</script><script src="/static/a.js"></script><script type="application/ld+json">{"a":1}</script>'
  const stamped = stampNonce(html, 'abc')
  assert.match(stamped, /<script nonce="abc">window/)
  assert.match(stamped, /<script src="\/static\/a\.js"><\/script>/)
  assert.match(stamped, /<script nonce="abc" type="application\/ld\+json">/)
})

test('a script that already has a nonce is not stamped twice', () => {
  const stamped = stampNonce('<script nonce="old">x</script>', 'new')
  assert.equal((stamped.match(/nonce=/g) ?? []).length, 1)
  assert.match(stamped, /nonce="old"/)
})
