import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { RatesRequest } from '@shopnex/app'
import { DEFAULT_TARIFF, type Tariff } from '../src/tariff'
import { MAX_RATES, candidatesFor, quoteRates, type PricingConfig } from '../src/pricing'

const parcel = { itemWeightGrams: 500, lengthCm: 20, widthCm: 15, heightCm: 10 }
const config = (patch: Partial<PricingConfig> = {}): PricingConfig => ({ shipFromPin: '110001', parcel, ...patch })
const confirmed = (patch: Partial<Tariff> = {}): Tariff => ({ ...DEFAULT_TARIFF, confirmedAt: '2026-12-05', ...patch })
const near = (patch: Partial<RatesRequest> = {}): RatesRequest => ({
  kind: 'rates',
  id: 'r1',
  instance: 'https://shop.example.com',
  shopId: 's1',
  currency: 'INR',
  destination: { countryCode: 'IN', province: 'MH', city: 'Mumbai', zip: '110002', address1: null, address2: null },
  items: [{ sku: 'a', fulfilledBy: null, title: 'Mug', quantity: 2, priceCents: 25_000 }],
  subtotalCents: 50_000,
  ...patch,
})

describe('what the buyer reads', () => {
  test('a COD-only store labels the surcharge, instead of hiding it in the price', () => {
    const rate = quoteRates(config(), confirmed({ cod: 'always' }), near())[0]!
    assert.match(rate.name, /COD$/, `expected a COD label, got "${rate.name}"`)
  })

  test('a prepaid rate says nothing about payment', () => {
    const rate = quoteRates(config(), confirmed(), near())[0]!
    assert.doesNotMatch(rate.name, /COD|Prepaid/)
  })

  test('separate modes are named, and the surcharge is visible on the COD one', () => {
    const rates = quoteRates(config(), confirmed({ cod: 'separate' }), near())
    const prepaid = rates.find((r) => r.code === 'kitna:india-post:standard:prepaid')!
    const cod = rates.find((r) => r.code === 'kitna:india-post:standard:cod')!
    assert.equal(prepaid.name, 'India Post Prepaid')
    assert.equal(cod.name, 'India Post COD')
    assert.ok(cod.priceCents > prepaid.priceCents)
  })
})

describe('the cap on how many rates ShopNex keeps', () => {
  test('every candidate is counted, so the settings page can warn before a courier silently disappears', () => {
    const all = confirmed({ cod: 'separate', modes: ['standard', 'express', 'surface'] })
    assert.equal(candidatesFor(config(), all, near()).length, 48)
    assert.equal(quoteRates(config(), all, near()).length, MAX_RATES)
  })

  test('the cheapest per courier survive rather than one courier flooding the list', () => {
    const all = confirmed({ cod: 'separate', modes: ['standard', 'express', 'surface'] })
    const kept = quoteRates(config(), all, near())
    const couriers = new Set(kept.map((r) => r.code.split(':')[1]))
    assert.equal(couriers.size, 8, `all eight couriers should survive, got ${[...couriers].join(', ')}`)
  })

  test('under the cap nothing is dropped', () => {
    const rates = quoteRates(config(), confirmed(), near())
    assert.equal(rates.length, 8)
  })
})
