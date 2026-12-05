// The one renderer for API HTML. ShopNex sanitizes already; this is the second layer, and it must be provably a layer:
// script, event handlers and javascript: URLs are gone, prose survives.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { sanitizeApiHtml } from '../src/lib/safe-html'

test('scripts do not survive', () => {
  const html = sanitizeApiHtml('<p>Hi</p><script>alert(1)</script>')
  assert.doesNotMatch(html, /<script/i)
  assert.doesNotMatch(html, /alert/)
})

test('event handler attributes do not survive', () => {
  const html = sanitizeApiHtml('<img src="https://cdn/x.png" onerror="alert(1)"><p onclick="x()">Silk</p>')
  assert.doesNotMatch(html, /onerror/i)
  assert.doesNotMatch(html, /onclick/i)
})

test('javascript: URLs do not survive', () => {
  const html = sanitizeApiHtml('<a href="javascript:alert(1)">Click</a>')
  assert.doesNotMatch(html, /javascript:/i)
})

test('data: URLs do not survive on images', () => {
  const html = sanitizeApiHtml('<img src="data:text/html;base64,PHNjcmlwdD4=">')
  assert.doesNotMatch(html, /data:text/i)
})

test('prose survives: p, a[href], strong, ul, h2', () => {
  const html = sanitizeApiHtml(
    '<h2>A heading</h2><p>Some <strong>bold</strong> and <a href="https://example.com">a link</a>.</p><ul><li>One</li></ul>',
  )
  assert.match(html, /<h2>A heading<\/h2>/)
  assert.match(html, /<strong>bold<\/strong>/)
  assert.match(html, /<a href="https:\/\/example.com"/)
  assert.match(html, /<ul><li>One<\/li><\/ul>/)
})

test('an external link gets noopener and a new tab', () => {
  const html = sanitizeApiHtml('<a href="https://example.com">Out</a>')
  assert.match(html, /rel="noopener noreferrer"/)
  assert.match(html, /target="_blank"/)
})

test('an internal link stays in the same tab', () => {
  const html = sanitizeApiHtml('<a href="/shop">Shop</a>')
  assert.doesNotMatch(html, /target="_blank"/)
})

test('iframes, forms and styles do not survive', () => {
  const html = sanitizeApiHtml('<iframe src="https://x"></iframe><form><input></form><style>p{}</style>')
  assert.doesNotMatch(html, /<iframe/i)
  assert.doesNotMatch(html, /<form/i)
  assert.doesNotMatch(html, /<input/i)
  assert.doesNotMatch(html, /<style/i)
})
