import { test } from 'node:test'
import assert from 'node:assert/strict'
import { formatMoney } from '../src/lib/domain/money'

test('INR uses Indian grouping regardless of shop language', () =>
  assert.equal(formatMoney({ amountMinor: 14999900, currencyCode: 'INR' }, 'en'), '₹1,49,999'))

test('USD follows the language', () =>
  assert.equal(formatMoney({ amountMinor: 1499, currencyCode: 'USD' }, 'en'), '$14.99'))

test('zero-decimal currency', () =>
  assert.equal(formatMoney({ amountMinor: 1500, currencyCode: 'JPY' }, 'en'), '¥1,500'))

// Intl separates the code/symbol from the number with U+00A0 (a non-breaking space), which looks the same and must not
// wrap. The assertions normalise it so they state the visible result.
const visible = (s: string) => s.replace(/\u00a0/g, ' ')

test('a currency with three decimals divides by a thousand', () =>
  assert.equal(visible(formatMoney({ amountMinor: 1234567, currencyCode: 'KWD' }, 'en')), 'KWD 1,234.567'))

test('the shop language picks the format for other currencies', () =>
  assert.equal(visible(formatMoney({ amountMinor: 149900, currencyCode: 'EUR' }, 'de-DE')), '1.499,00 €'))

test('an invalid language falls back to English', () =>
  assert.equal(formatMoney({ amountMinor: 1499, currencyCode: 'USD' }, 'not a language'), '$14.99'))
