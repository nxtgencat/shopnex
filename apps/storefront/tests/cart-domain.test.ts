// Review Focus #2: a cart that outlives its stock. The line rules are pure, so the drawer, the cart page and checkout all
// agree about what is wrong with a line.
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { lineStatus, freeShippingSignal, cartCount, cartSubtotal } from '../src/lib/domain/cart'

test('an unavailable line is surfaced, not dropped', () => {
  assert.deepEqual(lineStatus({ availableForSale: false, quantity: 2 }), { problem: 'unavailable' })
})

test('quantity over stock is a problem even when the line says available', () => {
  assert.deepEqual(lineStatus({ availableForSale: true, quantity: 0 }), { problem: 'empty' })
})

test('a healthy line has no problem', () => {
  assert.deepEqual(lineStatus({ availableForSale: true, quantity: 1 }), { problem: null })
})

test('a cart counts quantities, not lines', () => {
  assert.equal(
    cartCount([{ quantity: 2 }, { quantity: 3 }]),
    5,
  )
  assert.equal(cartCount([]), 0)
})

test('the subtotal is summed in minor units, never as a float', () => {
  const money = (amountMinor: number) => ({ amountMinor, currencyCode: 'INR' })
  assert.equal(
    cartSubtotal([
      { cost: { totalAmount: money(149900) } } as never,
      { cost: { totalAmount: money(1) } } as never,
    ]),
    149901,
  )
})

test('a zero-priced shipping rate is the honest "free shipping unlocked" signal', () => {
  const signal = freeShippingSignal([
    { title: 'Standard', price: { amountMinor: 0, currencyCode: 'INR' } },
    { title: 'Express', price: { amountMinor: 24900, currencyCode: 'INR' } },
  ])
  assert.deepEqual(signal, { kind: 'unlocked' })
})

test('otherwise the cheapest rate is named with its price — never an invented distance', () => {
  const signal = freeShippingSignal([
    { title: 'Express', price: { amountMinor: 24900, currencyCode: 'INR' } },
    { title: 'Standard', price: { amountMinor: 9900, currencyCode: 'INR' } },
  ])
  assert.deepEqual(signal, { kind: 'rate', title: 'Standard', price: { amountMinor: 9900, currencyCode: 'INR' } })
})

test('no rates at all is silence, not a claim', () => {
  assert.equal(freeShippingSignal([]), null)
})
