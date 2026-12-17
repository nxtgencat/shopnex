import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { RatesRequest } from '@shopnex/app'
import { DEFAULT_PARCEL, type Config } from '../src/config'
import { DEFAULT_TARIFF } from '../src/tariff'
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
const config = (patch: Partial<Config> = {}): Config => ({
  shipFromPin: '110001',
  parcel: DEFAULT_PARCEL,
  tariff: { ...DEFAULT_TARIFF, confirmedAt: '2026-12-05' },
  ...patch,
})

describe('ratesFor', () => {
  test('prices in the currency the request names', () => {
    assert.equal(ratesFor(config(), 'INR', request()).rates[0]!.priceCents, 4300)
  })
  test('nothing for a shop that is not INR', () => {
    assert.deepEqual(ratesFor(config(), 'USD', request({ currency: 'USD' })).rates, [])
  })
  test('nothing for an unconfirmed card, and no throw', () => {
    assert.deepEqual(ratesFor(config({ tariff: DEFAULT_TARIFF }), 'INR', request()).rates, [])
  })
  test('a malformed request is refused, not thrown on', () => {
    assert.deepEqual(ratesFor(config(), 'INR', {} as never).rates, [])
  })
})
