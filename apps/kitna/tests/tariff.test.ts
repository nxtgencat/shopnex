import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { DEFAULT_TARIFF, normalizePin, validateTariff } from '../src/tariff'

describe('defaults', () => {
  test('eight couriers, all valid, not yet confirmed', () => {
    assert.equal(DEFAULT_TARIFF.couriers.length, 8)
    assert.equal(DEFAULT_TARIFF.confirmedAt, null)
    assert.equal(DEFAULT_TARIFF.cod, 'off')
    assert.deepEqual(DEFAULT_TARIFF.modes, ['standard'])
    assert.equal(validateTariff(DEFAULT_TARIFF).ok, true)
  })

  test('the rupee figures are the spec table', () => {
    const byCode = Object.fromEntries(DEFAULT_TARIFF.couriers.map((c) => [c.code, c]))
    assert.deepEqual(
      {
        base: byCode['india-post']!.baseRate,
        per: byCode['india-post']!.perKgRate,
        cod: byCode['india-post']!.codMin,
      },
      { base: 25, per: 8, cod: 35 },
    )
    assert.deepEqual(
      { base: byCode.delhivery!.baseRate, per: byCode.delhivery!.perKgRate },
      { base: 45, per: 15 },
    )
    assert.equal(byCode['blue-dart']!.etaDays[0], 2)
  })
})

describe('validation', () => {
  const withCourier = (patch: Record<string, unknown>) => ({
    ...DEFAULT_TARIFF,
    couriers: [{ ...DEFAULT_TARIFF.couriers[0]!, ...patch }],
  })

  test('rejects a negative base rate, naming the row', () => {
    const result = validateTariff(withCourier({ baseRate: -1 }))
    assert.equal(result.ok, false)
    if (!result.ok) assert.match(result.errors.join('\n'), /India Post/)
  })

  test('rejects a missing code and a duplicate code', () => {
    assert.equal(validateTariff(withCourier({ code: '' })).ok, false)
    const dupe = { ...DEFAULT_TARIFF, couriers: [DEFAULT_TARIFF.couriers[0], DEFAULT_TARIFF.couriers[0]] }
    const result = validateTariff(dupe)
    assert.equal(result.ok, false)
    if (!result.ok) assert.match(result.errors.join('\n'), /duplicate/i)
  })

  test('rejects a COD percent of zero or more than 100', () => {
    assert.equal(validateTariff(withCourier({ codPercent: 0 })).ok, false)
    assert.equal(validateTariff(withCourier({ codPercent: 101 })).ok, false)
  })

  test('rejects an ETA that runs backwards', () => {
    assert.equal(validateTariff(withCourier({ etaDays: [7, 3] })).ok, false)
  })

  test('rejects a cod mode and delivery modes it does not know', () => {
    assert.equal(validateTariff({ ...DEFAULT_TARIFF, cod: 'sometimes' }).ok, false)
    assert.equal(validateTariff({ ...DEFAULT_TARIFF, modes: ['teleport'] }).ok, false)
  })

  test('a non-object, a null, and a bare string are refused, not thrown on', () => {
    for (const value of [null, undefined, 'x', 42, []]) {
      assert.equal(validateTariff(value).ok, false)
    }
  })
})

describe('normalizePin', () => {
  test('keeps six digits, refuses anything else', () => {
    assert.equal(normalizePin('110001'), '110001')
    assert.equal(normalizePin(' 110001 '), '110001')
    assert.equal(normalizePin('11001'), null)
    assert.equal(normalizePin('1100011'), null)
    assert.equal(normalizePin('11000a'), null)
    assert.equal(normalizePin(''), null)
    assert.equal(normalizePin(null), null)
    assert.equal(normalizePin(undefined), null)
  })

  test('a leading zero survives', () => {
    assert.equal(normalizePin('011001'), '011001')
    assert.equal(normalizePin('000000'), '000000')
  })
})
