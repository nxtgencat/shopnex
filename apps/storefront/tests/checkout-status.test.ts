// The two questions the placed pages ask, kept pure so they can be tested without a browser.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { isRetryable, isSettled, shoppingCart } from '../src/lib/domain/order'

test('a manual order never offers a retry: there is no provider page to go back to', () => {
  assert.equal(isRetryable({ payment: null, cancelledAt: null }), false)
})

test('an app attempt that failed or expired offers a retry, unless the order was cancelled', () => {
  assert.equal(isRetryable({ payment: { status: 'rejected' }, cancelledAt: null }), true)
  assert.equal(isRetryable({ payment: { status: 'expired' }, cancelledAt: null }), true)
  assert.equal(isRetryable({ payment: { status: 'pending' }, cancelledAt: null }), false)
  assert.equal(isRetryable({ payment: { status: 'resolved' }, cancelledAt: null }), false)
  assert.equal(isRetryable({ payment: { status: 'rejected' }, cancelledAt: '2026-01-01T00:00:00Z' }), false)
})

test('settled means there is nothing left to wait for', () => {
  assert.equal(isSettled({ financialStatus: 'paid' }), true)
  assert.equal(isSettled({ financialStatus: 'refunded' }), true)
  assert.equal(isSettled({ financialStatus: 'partially_refunded' }), true)
  assert.equal(isSettled({ financialStatus: 'pending' }), false)
  assert.equal(isSettled({ financialStatus: 'pending', cancelledAt: '2026-01-01T00:00:00Z' }), true)
})

test('a checked-out cart is history on a shopping page, and an active one is not', () => {
  const active = { status: 'active' as const, lines: 1 }
  const completed = { status: 'completed' as const, lines: 1 }
  assert.equal(shoppingCart(active), active)
  assert.equal(shoppingCart(completed), null, 'a placed order must not block the next one')
  assert.equal(shoppingCart(null), null)
  assert.equal(shoppingCart(undefined), null)
})
