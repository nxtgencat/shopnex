// Review Focus #3: the app must never claim "paid" from a redirect or a cached value. The timeline is pure, so this is
// where that rule is pinned.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { orderTimeline, canPay, isAwaitingPayment } from '../src/lib/domain/order'

const order = (patch: Record<string, unknown> = {}) =>
  ({
    financialStatus: 'pending',
    fulfillmentStatus: 'unfulfilled',
    cancelledAt: null,
    paymentMethod: 'Cashfree',
    ...patch,
  }) as never

test('an unpaid app order can be paid again', () => assert.equal(canPay(order({ paymentMethod: 'Cashfree' })), true))

test('a cancelled order cannot', () => assert.equal(canPay(order({ cancelledAt: new Date().toISOString() })), false))

test('the timeline never claims paid without the server saying so', () =>
  assert.equal(orderTimeline(order({})).find((step) => step.id === 'paid')?.state, 'pending'))

test('a paid order says paid, because the server said so', () =>
  assert.equal(orderTimeline(order({ financialStatus: 'paid' })).find((step) => step.id === 'paid')?.state, 'done'))

test('a refunded order is done, not paid', () => {
  const steps = orderTimeline(order({ financialStatus: 'refunded' }))
  assert.equal(steps.find((step) => step.id === 'paid')?.state, 'done')
  assert.equal(steps.find((step) => step.id === 'refunded')?.state, 'done')
})

test('a cancelled order stops the timeline there', () => {
  const steps = orderTimeline(order({ cancelledAt: new Date().toISOString() }))
  assert.equal(steps.find((step) => step.id === 'cancelled')?.state, 'done')
  assert.equal(steps.find((step) => step.id === 'fulfilled')?.state, 'pending')
})

test('a manual payment awaiting confirmation is not "paid"', () => {
  assert.equal(orderTimeline(order({ paymentMethod: 'Cash on delivery' })).find((step) => step.id === 'paid')?.state, 'pending')
})

test('an order with an app method and no payment yet is awaiting payment', () => {
  assert.equal(isAwaitingPayment(order({ paymentMethod: 'Cashfree', financialStatus: 'pending' })), true)
})

test('a manual order is not "awaiting payment" in the app sense — the shop confirms it', () => {
  assert.equal(isAwaitingPayment(order({ paymentMethod: 'Cash on delivery', financialStatus: 'pending' })), false)
})

test('a fulfilled order marks fulfilment done', () =>
  assert.equal(orderTimeline(order({ fulfillmentStatus: 'fulfilled' })).find((step) => step.id === 'fulfilled')?.state, 'done'))

test('a partially fulfilled order is in progress, not done', () =>
  assert.equal(
    orderTimeline(order({ fulfillmentStatus: 'partial' })).find((step) => step.id === 'fulfilled')?.state,
    'current',
  ))
