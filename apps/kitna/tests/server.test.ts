import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { RatesRequest } from '@shopnex/app'
import { DEFAULT_TARIFF } from '../src/tariff'
import { DEFAULT_PARCEL } from '../src/config'
import { ratesFor } from '../src/rates'

const request = (patch: Partial<RatesRequest> = {}): RatesRequest => ({
  kind: 'rates',
  id: 'r1',
  instance: 'https://shop.example.com',
  shopId: 's1',
  currency: 'INR',
  destination: { countryCode: 'IN', province: 'MH', city: 'Mumbai', zip: '400001', address1: null, address2: null },
  items: [{ sku: 'a', fulfilledBy: null, title: 'Mug', quantity: 2, priceCents: 25_000 }],
  subtotalCents: 50_000,
  ...patch,
})

describe('ratesFor', () => {
  test('answers rates for a valid request', () => {
    const answer = ratesFor(
      { shipFromPin: '110001', parcel: DEFAULT_PARCEL, tariff: { ...DEFAULT_TARIFF, confirmedAt: '2026-12-05' } },
      'INR',
      request(),
    )
    assert.ok(answer.rates.length > 0)
    assert.equal(answer.rates[0]!.priceCents, 4300)
  })

  test('an unconfirmed tariff answers nothing, and does not throw', () => {
    const answer = ratesFor({ shipFromPin: '110001', parcel: DEFAULT_PARCEL, tariff: DEFAULT_TARIFF }, 'INR', request())
    assert.deepEqual(answer.rates, [])
  })

  test('a shop that is not INR answers nothing', () => {
    const answer = ratesFor(
      {
        shipFromPin: '110001',
        parcel: DEFAULT_PARCEL,
        tariff: { ...DEFAULT_TARIFF, confirmedAt: '2026-12-05' },
      },
      'USD',
      request({ currency: 'USD' }),
    )
    assert.deepEqual(answer.rates, [])
  })

  test('a malformed request is refused, not thrown on', () => {
    const answer = ratesFor(
      {
        shipFromPin: '110001',
        parcel: DEFAULT_PARCEL,
        tariff: { ...DEFAULT_TARIFF, confirmedAt: '2026-12-05' },
      },
      'INR',
      {} as never,
    )
    assert.deepEqual(answer.rates, [])
  })
})
