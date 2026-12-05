// Checkout's address rules mirror the hosted checkout's schema, so a guest cannot submit something the server rejects.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { validateCheckout, shipsTo, addressForQuote } from '../src/lib/domain/checkout'

const base = {
  email: 'a@b.co',
  firstName: 'A',
  lastName: 'B',
  company: '',
  address1: '1 Road',
  address2: '',
  city: 'Pune',
  province: 'Maharashtra',
  countryCode: 'IN',
  zip: '411001',
  phone: '9876543210',
}

test('India needs a 6-digit PIN', () => {
  assert.equal(validateCheckout({ ...base, zip: '41100' }).zip, 'Enter a 6-digit PIN code')
  assert.deepEqual(validateCheckout(base), {})
})

test('a phone is required to place the order but not to price shipping', () => {
  assert.equal(validateCheckout({ ...base, phone: '' }).phone !== undefined, true)
  assert.equal(validateCheckout({ ...base, phone: '' }, { requirePhone: false }).phone, undefined)
})

test('ship-to list is a hard gate', () => {
  assert.equal(shipsTo('US', ['IN']), false)
  assert.equal(shipsTo('IN', []), true)
})

test('email is required and must look like one', () => {
  assert.equal(validateCheckout({ ...base, email: '' }).email, 'Enter your email')
  assert.equal(validateCheckout({ ...base, email: 'nope' }).email, 'Enter a valid email')
})

test('the address fields the server requires are required here', () => {
  const errors = validateCheckout({ ...base, firstName: '', address1: '', city: '', countryCode: '' })
  assert.ok(errors.firstName)
  assert.ok(errors.address1)
  assert.ok(errors.city)
  assert.ok(errors.countryCode)
})

test('a phone, when given, must have enough digits', () => {
  assert.equal(validateCheckout({ ...base, phone: '123' }).phone, 'Enter a valid phone number')
})

test('only the fields the quote needs are sent to price shipping', () => {
  assert.deepEqual(addressForQuote(base), {
    countryCode: 'IN',
    province: 'Maharashtra',
    city: 'Pune',
    zip: '411001',
    address1: '1 Road',
  })
})
