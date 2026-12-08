import { test } from 'node:test'
import assert from 'node:assert/strict'
import { messageForError } from '../src/data/api/errors'
import { resolveBaseUrl } from '../src/data/api/base-url'

const orpc = (code: string, data: unknown = {}) => ({ code, data, message: 'x', status: 400 })

test('out of stock names the remaining count', () =>
  assert.match(messageForError(orpc('OUT_OF_STOCK', { merchandiseId: 'v', available: 2 })), /2/))

test('an item with none left says so', () =>
  assert.match(messageForError(orpc('OUT_OF_STOCK', { merchandiseId: 'v', available: 0 })), /sold out/i))

test('expired code is actionable', () =>
  assert.match(messageForError(orpc('BAD_REQUEST', { code: 'DISCOUNT_NOT_APPLICABLE' })), /code/i))

test('a variant that no longer exists points at the cart', () =>
  assert.match(messageForError(orpc('BAD_REQUEST', { code: 'VARIANT_NOT_FOUND' })), /cart|no longer/i))

test('an expired session is a sign-in message, not a crash', () =>
  assert.match(messageForError(orpc('UNAUTHORIZED')), /sign in/i))

test('unknown errors are generic, never raw', () =>
  assert.equal(messageForError(new Error('SQL: select * from users')), 'Something went wrong. Please try again.'))

test('a plain object that crossed a boundary still maps by code', () =>
  assert.match(messageForError({ code: 'OUT_OF_STOCK', data: { available: 1 } } as unknown), /1/))

// The server is the storefront process, the API is another origin, and each needs a different URL.
test('server-side calls use the private API origin', () =>
  assert.equal(
    resolveBaseUrl({
      runtime: 'server',
      SHOPNEX_URL: 'http://localhost:3000',
      SHOPNEX_PUBLIC_URL: 'http://localhost:4321',
    }),
    'http://localhost:3000',
  ))

test('browser calls use the public API origin, which may be the same server', () =>
  assert.equal(
    resolveBaseUrl({
      runtime: 'browser',
      SHOPNEX_URL: 'http://localhost:3000',
      SHOPNEX_PUBLIC_URL: 'https://api.shop.example',
    }),
    'https://api.shop.example',
  ))

test('a missing public URL falls back to the private one', () =>
  assert.equal(resolveBaseUrl({ runtime: 'browser', SHOPNEX_URL: 'http://localhost:3000' }), 'http://localhost:3000'))

test('a trailing slash is dropped so paths do not double up', () =>
  assert.equal(resolveBaseUrl({ runtime: 'server', SHOPNEX_URL: 'http://localhost:3000/' }), 'http://localhost:3000'))

test('a missing API origin fails loudly at startup, not silently per request', () =>
  assert.throws(() => resolveBaseUrl({ runtime: 'server' }), /SHOPNEX_URL/))
