// The guest-readable shapes: what a buyer who is not signed in may learn about their placed order.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { CustomerOrder, CustomerOrderSummary } from '../src/schemas'

test('the guest order summary is the customer order without address, instructions or staff fields', () => {
  const keys = Object.keys(CustomerOrderSummary.shape).sort()
  assert.deepEqual(keys, [
    'cancelledAt',
    'createdAt',
    'financialStatus',
    'fulfillmentStatus',
    'fulfillments',
    'id',
    'lines',
    'orderNumber',
    'paymentMethod',
    'shippingPrice',
    'subtotalPrice',
    'totalDiscounts',
    'totalPrice',
    'totalTax',
  ])
})

test('every field the summary omits is one a guest must not see', () => {
  for (const omitted of ['shippingAddress', 'paymentInstructions', 'customFields']) {
    assert.ok(!(omitted in CustomerOrderSummary.shape), `${omitted} must not be in the summary`)
    assert.ok(omitted in CustomerOrder.shape, `${omitted} is part of the full order`)
  }
})
