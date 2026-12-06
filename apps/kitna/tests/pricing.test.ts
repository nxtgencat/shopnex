import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import type { RatesRequest } from '@shopnex/app'
import { DEFAULT_TARIFF, type Tariff } from '../src/tariff'
import { billableWeight, chargeableWeight, quoteRates, sameZone, type PricingConfig } from '../src/pricing'

const parcel = { itemWeightGrams: 500, lengthCm: 20, widthCm: 15, heightCm: 10 }
const config = (patch: Partial<PricingConfig> = {}): PricingConfig => ({
  shipFromPin: '110001',
  parcel,
  ...patch,
})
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
const confirmed = (patch: Partial<Tariff> = {}): Tariff => ({ ...DEFAULT_TARIFF, confirmedAt: '2026-12-05', ...patch })

describe('weight', () => {
  test('the 1 kg floor', () => {
    assert.equal(chargeableWeight([{ quantity: 1 }], parcel, DEFAULT_TARIFF), 1)
  })
  test('actual weight wins when it is larger', () => {
    assert.equal(chargeableWeight([{ quantity: 7 }], parcel, DEFAULT_TARIFF), 3.5)
  })
  test('volumetric wins when it is larger', () => {
    const box = { ...parcel, lengthCm: 60 }
    assert.equal(chargeableWeight([{ quantity: 1 }], box, DEFAULT_TARIFF), 1.8)
  })
  test('slabs round up to the next 500 g', () => {
    assert.equal(billableWeight(1.8), 2)
    assert.equal(billableWeight(0.5), 0.5)
    assert.equal(billableWeight(1.01), 1.5)
    assert.equal(billableWeight(1), 1)
  })
})

describe('zone', () => {
  test('the first PIN digit decides', () => {
    assert.equal(sameZone('110001', '110002'), true)
    assert.equal(sameZone('110001', '400001'), false)
    assert.equal(sameZone('011001', '011002'), true)
  })
})

describe('quotes', () => {
  test('1 kg same zone, India Post: base 25, weight 8, total 33', () => {
    const same = quoteRates(
      config(),
      confirmed(),
      request({ destination: { ...request().destination, zip: '110002' } }),
    )
    const rate = same.find((r) => r.code === 'kitna:india-post:standard')!
    assert.equal(rate.priceCents, 100 * 33)
    assert.equal(rate.name, 'India Post')
    assert.equal(rate.description, '5-10 days')
  })

  test('1 kg different zone, India Post: 33 + 10 = 43', () => {
    const rate = quoteRates(config(), confirmed(), request()).find((r) => r.code === 'kitna:india-post:standard')!
    assert.equal(rate.priceCents, 100 * 43)
  })

  test('7 kg same zone, Delhivery: 45 + 195 = 240', () => {
    const rates = quoteRates(
      config(),
      confirmed(),
      request({
        items: [{ sku: 'a', fulfilledBy: null, title: 'Big', quantity: 14, priceCents: 1000 }],
        destination: {
          countryCode: 'IN',
          province: 'DL',
          city: 'Delhi',
          zip: '110001',
          address1: null,
          address2: null,
        },
      }),
    )
    assert.equal(rates.find((r) => r.code === 'kitna:delhivery:standard')!.priceCents, 100 * 240)
  })

  test('cheapest first, every code deterministic', () => {
    const rates = quoteRates(config(), confirmed(), request())
    assert.deepEqual(
      [...rates].map((r) => r.priceCents),
      [...rates].map((r) => r.priceCents).sort((a, b) => a - b),
    )
    assert.deepEqual(
      quoteRates(config(), confirmed(), request()).map((r) => r.code),
      rates.map((r) => r.code),
    )
  })

  test('COD is off by default, and when on it is a floor or a percentage', () => {
    const off = quoteRates(config(), confirmed(), request()).find((r) => r.code === 'kitna:india-post:standard')!
    assert.equal(off.name.includes('COD'), false)
    // Same zone, so the COD amounts are the card's own and easy to read
    const near = (patch: Partial<RatesRequest> = {}) =>
      request({ ...patch, destination: { ...request().destination, zip: '110002', ...patch.destination } })
    const codRate = quoteRates(config(), confirmed({ cod: 'separate' }), near()).find(
      (r) => r.code === 'kitna:india-post:standard:cod',
    )!
    // 2 × ₹250 = ₹500 at 2% = ₹10, below the ₹35 floor
    assert.equal(codRate.priceCents, 100 * (33 + 35))
    const big = quoteRates(
      config(),
      confirmed({ cod: 'separate' }),
      near({ items: [{ sku: 'a', fulfilledBy: null, title: 'Ring', quantity: 1, priceCents: 500_000 }] }),
    )
    const bigCod = big.find((r) => r.code === 'kitna:india-post:standard:cod')!
    // ₹5000 at 2% = ₹100, above the floor
    assert.equal(bigCod.priceCents, 100 * (33 + 100))
  })

  test('a CJ line adds nothing to the parcel and nothing to the COD base', () => {
    const mixed = request({
      items: [
        { sku: 'a', fulfilledBy: null, title: 'Mug', quantity: 2, priceCents: 25_000 },
        { sku: 'CJ-1', fulfilledBy: 'app_cj_dropshipping', title: 'Lamp', quantity: 50, priceCents: 900_000 },
      ],
      subtotalCents: 45_100_000,
      destination: { ...request().destination, zip: '110002' },
    })
    const codRate = quoteRates(config(), confirmed({ cod: 'separate' }), mixed).find(
      (r) => r.code === 'kitna:india-post:standard:cod',
    )!
    // ₹1000 of mugs at 2% = ₹20, still under the ₹35 floor. The ₹4.5 lakh CJ lamp would have blown past it.
    assert.equal(codRate.priceCents, 100 * (33 + 35), 'the ₹1000 of mugs hits the floor; the CJ lamp is ignored')
  })

  test('express scales and shortens the ETA; surface the inverse', () => {
    const rates = quoteRates(config(), confirmed({ modes: ['standard', 'express', 'surface'] }), request())
    const standard = rates.find((r) => r.code === 'kitna:india-post:standard')!
    const express = rates.find((r) => r.code === 'kitna:india-post:express')!
    const surface = rates.find((r) => r.code === 'kitna:india-post:surface')!
    assert.ok(express.priceCents > standard.priceCents)
    assert.ok(surface.priceCents < standard.priceCents)
    assert.equal(express.description, '4-9 days')
    assert.equal(surface.description, '7-13 days')
  })

  test('never more than 20 rates', () => {
    const all = confirmed({ cod: 'separate', modes: ['standard', 'express', 'surface'] })
    assert.equal(quoteRates(config(), all, request()).length, 20)
  })

  test('a huge invoice still prices', () => {
    const rates = quoteRates(
      config(),
      confirmed({ cod: 'separate' }),
      request({ items: [{ sku: 'a', fulfilledBy: null, title: 'Gold', quantity: 1, priceCents: 50_000_000 }] }),
    )
    assert.ok(rates.length > 0)
    for (const r of rates) assert.ok(Number.isInteger(r.priceCents) && r.priceCents > 0)
  })
})

describe('refusals', () => {
  const empty = (patch: Partial<RatesRequest>, cfg: Partial<PricingConfig> = {}, tariff: Tariff = confirmed()) =>
    assert.deepEqual(quoteRates(config(cfg), tariff, request(patch)), [])

  test('currency and country', () => {
    empty({ currency: 'USD' })
    empty({ destination: { ...request().destination, countryCode: 'US' } })
  })
  test('missing or malformed PINs on either side', () => {
    empty({}, { shipFromPin: null })
    empty({}, { shipFromPin: '11001' })
    empty({ destination: { ...request().destination, zip: null } })
    empty({ destination: { ...request().destination, zip: '40a001' } })
  })
  test('nothing the shop ships', () => {
    empty({ items: [{ sku: 'C', fulfilledBy: 'app_cj_dropshipping', title: 'Lamp', quantity: 1, priceCents: 100 }] })
  })
  test('every courier off, and an unconfirmed or empty tariff', () => {
    empty({}, {}, confirmed({ couriers: DEFAULT_TARIFF.couriers.map((c) => ({ ...c, active: false })) }))
    empty({}, {}, { ...DEFAULT_TARIFF, confirmedAt: null })
    empty({}, {}, confirmed({ couriers: [] }))
  })
  test('chargeable weight above 50 kg', () => {
    const heavy = quoteRates(config({ parcel: { ...parcel, itemWeightGrams: 60_000 } }), confirmed(), request())
    assert.deepEqual(heavy, [])
  })
})
