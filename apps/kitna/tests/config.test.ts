import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { DEFAULT_TARIFF, type Tariff } from '../src/tariff'
import { DEFAULT_PARCEL, confirmTariff, isReady, resetTariff, stampTariff, type Config } from '../src/config'

const confirmed = { ...DEFAULT_TARIFF, confirmedAt: '2026-12-05T00:00:00.000Z' }
const config = (patch: Partial<Config> = {}): Config => ({
  shipFromPin: '110001',
  parcel: DEFAULT_PARCEL,
  tariff: confirmed,
  ...patch,
})

describe('isReady', () => {
  test('true only with a PIN, a confirmation, and rupees', () => {
    assert.equal(isReady(config(), 'INR'), true)
    assert.equal(isReady(config({ shipFromPin: null }), 'INR'), false)
    assert.equal(isReady(config({ tariff: { ...DEFAULT_TARIFF, confirmedAt: null } }), 'INR'), false)
    assert.equal(isReady(config(), 'USD'), false)
  })
  test('a shop that is not INR is never ready', () => {
    assert.equal(isReady(config({ tariff: { ...confirmed, confirmedAt: 'x' } }), 'EUR'), false)
  })
})

describe('going live', () => {
  test('saving stamps a time; the tariff itself is unchanged otherwise', () => {
    const stamped = stampTariff(DEFAULT_TARIFF)
    assert.equal(typeof stamped.confirmedAt, 'string')
    assert.deepEqual(stamped.couriers, DEFAULT_TARIFF.couriers)
    assert.equal(confirmTariff(config({ tariff: DEFAULT_TARIFF })).tariff.confirmedAt, stamped.confirmedAt)
  })

  test('a saved card is ready; a never-saved one is not, even with a PIN', () => {
    assert.equal(isReady(config({ tariff: stampTariff(DEFAULT_TARIFF) }), 'INR'), true)
    assert.equal(isReady(config({ tariff: DEFAULT_TARIFF }), 'INR'), false)
  })

  test('resetting restores the shipped couriers and multipliers, live on save, keeping checkout settings', () => {
    const edited = {
      ...confirmed,
      zoneMultiplier: 2,
      volumetricDivisor: 6000,
      cod: 'separate' as const,
      modes: ['standard', 'express'] as Tariff['modes'],
      couriers: [{ ...DEFAULT_TARIFF.couriers[0]!, name: 'My Courier', baseRate: 99 }],
    }
    const reset = resetTariff(edited)
    assert.deepEqual(reset.couriers, DEFAULT_TARIFF.couriers)
    assert.equal(reset.zoneMultiplier, DEFAULT_TARIFF.zoneMultiplier)
    assert.equal(reset.volumetricDivisor, DEFAULT_TARIFF.volumetricDivisor)
    assert.equal(typeof reset.confirmedAt, 'string')
    // Payment and delivery modes are checkout settings, not card numbers: they survive a reset
    assert.equal(reset.cod, 'separate')
    assert.deepEqual(reset.modes, ['standard', 'express'])
    // The reset card is a copy: editing it later must not rewrite the shipped defaults
    reset.couriers[0]!.etaDays[0] = 99
    assert.notEqual(DEFAULT_TARIFF.couriers[0]!.etaDays[0], 99)
  })
})
