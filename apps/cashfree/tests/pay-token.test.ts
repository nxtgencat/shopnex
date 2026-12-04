// The pay token: sealed with a key that survives a restart, and refused for every reason the page cannot explain.
import assert from 'node:assert/strict'
import { createHmac, hkdfSync } from 'node:crypto'
import { test } from 'node:test'
import { payTokenKey, readPayToken, sealPayToken, type PayPayload } from '../src/pay-token'

const KEY = payTokenKey('snxk_test_app_key_for_the_unit_tests_only').toString('hex')
const OTHER = payTokenKey('snxk_a_different_app_key').toString('hex')

const payload = (patch: Partial<PayPayload> = {}): PayPayload => ({
  paymentSessionId: 'session_a1VXIPJo8',
  environment: 'sandbox',
  orderNumber: 1042,
  amountCents: 123450,
  currency: 'INR',
  expiresAt: new Date(Date.now() + 60 * 60_000).toISOString(),
  ...patch,
})

test('a token round-trips', () => {
  // One payload, sealed and read back: two calls to payload() are a millisecond apart, which is a different value
  const value = payload()
  assert.deepEqual(readPayToken(sealPayToken(value, KEY), KEY), value)
})

test('a tampered token is refused', () => {
  const token = sealPayToken(payload(), KEY)
  const [body, signature] = token.split('.')
  // Flip a character in the payload: the signature no longer covers it
  const tampered = `${body!.slice(0, -1)}${body!.at(-1) === 'A' ? 'B' : 'A'}.${signature}`
  assert.equal(readPayToken(tampered, KEY), null)
})

test('a token whose signature was edited is refused', () => {
  const token = sealPayToken(payload(), KEY)
  const [body] = token.split('.')
  assert.equal(readPayToken(`${body}.${'A'.repeat(43)}`, KEY), null)
})

test('a token signed with another key is refused', () => {
  assert.equal(readPayToken(sealPayToken(payload(), OTHER), KEY), null)
})

test('a token survives a new process with the same app key', () => {
  // The old app sealed with a random per-process key, so a deploy broke every live checkout. The same app key
  // must derive the same token key, in a different process, forever.
  const value = payload()
  const token = sealPayToken(value, payTokenKey('snxk_production_app_key').toString('hex'))
  assert.deepEqual(readPayToken(token, payTokenKey('snxk_production_app_key').toString('hex')), value)
})

test('a token past its expiry is refused', () => {
  const now = Date.now()
  const token = sealPayToken(payload({ expiresAt: new Date(now - 1_000).toISOString() }), KEY)
  assert.equal(readPayToken(token, KEY, now), null)
})

test('a token inside its expiry is accepted', () => {
  const now = Date.now()
  const token = sealPayToken(payload({ expiresAt: new Date(now + 60_000).toISOString() }), KEY)
  assert.notEqual(readPayToken(token, KEY, now), null)
})

test('a malformed token is refused rather than throwing', () => {
  for (const bad of ['', '.', 'not-a-token', 'a.b.c', '.onlysig']) {
    assert.equal(readPayToken(bad, KEY), null, JSON.stringify(bad))
  }
})

test('a signed token carrying the wrong shape is refused', () => {
  // A signature proves who made it, not that it is a payload: the page must never try to open a checkout with this
  const wrong = Buffer.from(JSON.stringify({ orderNumber: 'ten' }), 'utf8').toString('base64url')
  const signature = createHmac('sha256', KEY).update(wrong).digest('base64url')
  assert.equal(readPayToken(`${wrong}.${signature}`, KEY), null)
})

test('the pay key is not the secret-sealing key', () => {
  // Both come from the app key, but HKDF gives them different info strings on purpose
  const pay = payTokenKey('snxk_same_secret')
  const sealing = Buffer.from(
    hkdfSync('sha256', Buffer.from('snxk_same_secret'), Buffer.alloc(0), 'shopnex-app-data-v1', 32),
  )
  assert.notEqual(pay.toString('hex'), sealing.toString('hex'))
})
