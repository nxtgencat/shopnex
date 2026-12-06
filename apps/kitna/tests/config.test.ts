import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { DEFAULT_TARIFF } from '../src/tariff'
import { DEFAULT_PARCEL, clearConfirmationOnEdit, confirmTariff, isReady, type Config } from '../src/config'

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
})
