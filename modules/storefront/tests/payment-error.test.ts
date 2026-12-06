// `paymentSessions.errorMessage` is written for staff. A buyer must never see the provider's own answer, so the
// storefront maps it to a closed set of sentences.
import assert from 'node:assert/strict'
import { test } from 'node:test'
import { buyerSafePaymentError } from '../src/storefront.mappers'

test('the decline sentences the webhook writes for buyers pass through unchanged', () => {
  for (const sentence of [
    'The payment was not completed',
    'Cashfree reversed this payment',
    'This payment was not captured',
    'The bank declined the payment',
    'The payment was declined for insufficient funds',
    'The payment attempt failed',
  ]) {
    assert.equal(buyerSafePaymentError(sentence), sentence)
  }
})

test('the expiry sentence is rewritten for a buyer', () => {
  assert.equal(buyerSafePaymentError('Not completed in time'), 'The payment was not completed in time.')
})

test('a replaced attempt says nothing: the buyer did nothing wrong', () => {
  assert.equal(buyerSafePaymentError('Replaced by a new payment attempt'), null)
})

test('provider and internal text never reach a buyer', () => {
  assert.equal(
    buyerSafePaymentError('Payments app unavailable: 500 {"error":"internal"}'),
    'The payment could not be completed.',
  )
  assert.equal(buyerSafePaymentError('anything else'), 'The payment could not be completed.')
})

test('no stored error means nothing to say', () => {
  assert.equal(buyerSafePaymentError(null), null)
})
