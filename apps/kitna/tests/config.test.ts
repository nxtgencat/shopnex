import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { DEFAULT_TARIFF } from '../src/tariff'
import { DEFAULT_PARCEL, canonical, clearConfirmationOnEdit, confirmTariff, isReady, type Config } from '../src/config'

const confirmed = { ...DEFAULT_TARIFF, confirmedAt: '2026-12-05T00:00:00.000Z' }
const config = (patch: Partial<Config> = {}): Config => ({
  shipFromPin: '110001',
  parcel: DEFAULT_PARCEL,
  tariff: confirmed,
  ...patch,
})

/** The same card with every object's keys in a different order: what jsonb hands back after a round trip. */
const reordered = <T>(value: T): T => {
  if (Array.isArray(value)) return value.map(reordered) as T
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .reverse()
        .map(([k, v]) => [k, reordered(v)]),
    ) as T
  }
  return value
}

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

describe('canonical', () => {
  test('key order does not matter, which is what jsonb does to a stored card', () => {
    assert.equal(canonical(DEFAULT_TARIFF), canonical(reordered(DEFAULT_TARIFF)))
  })
  test('a changed number still differs', () => {
    const edited = {
      ...DEFAULT_TARIFF,
      couriers: DEFAULT_TARIFF.couriers.map((c, i) => (i === 0 ? { ...c, baseRate: 26 } : c)),
    }
    assert.notEqual(canonical(DEFAULT_TARIFF), canonical(edited))
  })
})

describe('confirmation', () => {
  test('confirming stamps a time; the tariff itself is unchanged otherwise', () => {
    const stamped = confirmTariff(config({ tariff: DEFAULT_TARIFF }))
    assert.equal(typeof stamped.tariff.confirmedAt, 'string')
    assert.equal(stamped.tariff.couriers.length, DEFAULT_TARIFF.couriers.length)
  })

  test('editing any rate clears it', () => {
    const edited = {
      ...confirmed,
      couriers: confirmed.couriers.map((c, i) => (i === 0 ? { ...c, baseRate: c.baseRate + 1 } : c)),
    }
    assert.equal(clearConfirmationOnEdit(confirmed, edited).confirmedAt, null)
  })

  test('editing a mode or the zone multiplier clears it too', () => {
    assert.equal(clearConfirmationOnEdit(confirmed, { ...confirmed, cod: 'separate' }).confirmedAt, null)
    assert.equal(clearConfirmationOnEdit(confirmed, { ...confirmed, zoneMultiplier: 1.4 }).confirmedAt, null)
  })

  test('a re-confirmation with no changes keeps it', () => {
    assert.equal(clearConfirmationOnEdit(confirmed, confirmed).confirmedAt, confirmed.confirmedAt)
  })

  test('a card that only changed shape in the database keeps it', () => {
    // The stored card comes back from jsonb with its keys reordered; that is not an edit by the merchant
    assert.equal(clearConfirmationOnEdit(confirmed, reordered(confirmed)).confirmedAt, confirmed.confirmedAt)
  })
})
