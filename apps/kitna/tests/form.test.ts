import assert from 'node:assert/strict'
import { describe, test } from 'node:test'
import { DEFAULT_TARIFF } from '../src/tariff'
import { modesFromForm, parcelFromForm, tariffFromForm } from '../src/form'

const parcel = { itemWeightGrams: 500, lengthCm: 20, widthCm: 15, heightCm: 10 }

/** The rows the settings page renders, as the app bridge posts them: every value a string */
const formFrom = (tariff = DEFAULT_TARIFF): Record<string, unknown> => {
  const form: Record<string, unknown> = {
    zoneMultiplier: String(tariff.zoneMultiplier),
    volumetricDivisor: String(tariff.volumetricDivisor),
  }
  tariff.couriers.forEach((c, i) => {
    form[`couriers.${i}.code`] = c.code
    form[`couriers.${i}.name`] = c.name
    form[`couriers.${i}.baseRate`] = String(c.baseRate)
    form[`couriers.${i}.perKgRate`] = String(c.perKgRate)
    form[`couriers.${i}.codPercent`] = String(c.codPercent)
    form[`couriers.${i}.codMin`] = String(c.codMin)
    form[`couriers.${i}.etaFast`] = String(c.etaDays[0])
    form[`couriers.${i}.etaSlow`] = String(c.etaDays[1])
    form[`couriers.${i}.active`] = c.active ? 'yes' : 'no'
  })
  return form
}

describe('tariffFromForm', () => {
  test('round-trips the card the page rendered, with every value a string', () => {
    const back = tariffFromForm(formFrom(), DEFAULT_TARIFF)
    assert.equal(back.couriers.length, DEFAULT_TARIFF.couriers.length)
    assert.deepEqual(back.couriers[0], DEFAULT_TARIFF.couriers[0])
    assert.equal(back.zoneMultiplier, DEFAULT_TARIFF.zoneMultiplier)
  })

  test('a fractional correction the browser will accept, and the numbers stay as typed', () => {
    const form = formFrom()
    form['couriers.0.codPercent'] = '2.5'
    form.zoneMultiplier = '1.25'
    const back = tariffFromForm(form, DEFAULT_TARIFF)
    assert.equal(back.couriers[0]!.codPercent, 2.5)
    assert.equal(back.zoneMultiplier, 1.25)
  })

  test('an emptied field keeps the stored value instead of silently becoming zero', () => {
    const form = formFrom()
    form['couriers.0.baseRate'] = ''
    form['couriers.0.perKgRate'] = '   '
    form['couriers.0.etaFast'] = ''
    const back = tariffFromForm(form, DEFAULT_TARIFF)
    assert.equal(back.couriers[0]!.baseRate, DEFAULT_TARIFF.couriers[0]!.baseRate)
    assert.equal(back.couriers[0]!.perKgRate, DEFAULT_TARIFF.couriers[0]!.perKgRate)
    assert.equal(back.couriers[0]!.etaDays[0], DEFAULT_TARIFF.couriers[0]!.etaDays[0])
  })

  test('a name-only edit keeps every other number', () => {
    const form = formFrom()
    form['couriers.2.name'] = 'Xpressbees Air'
    const back = tariffFromForm(form, DEFAULT_TARIFF)
    assert.equal(back.couriers[2]!.name, 'Xpressbees Air')
    assert.deepEqual({ ...back.couriers[2]!, name: DEFAULT_TARIFF.couriers[2]!.name }, DEFAULT_TARIFF.couriers[2])
  })

  test('a code the merchant clears is kept from the stored row, so a rate id never goes missing', () => {
    const form = formFrom()
    form['couriers.1.code'] = ''
    assert.equal(tariffFromForm(form, DEFAULT_TARIFF).couriers[1]!.code, DEFAULT_TARIFF.couriers[1]!.code)
  })

  test('extra multiplier fields follow their code, not their position', () => {
    const priced = DEFAULT_TARIFF.couriers.map((c, i) =>
      i === 1 ? { ...c, expressMultiplier: 2.2 } : { ...c, expressMultiplier: 1.5 },
    )
    const withMultipliers = { ...DEFAULT_TARIFF, couriers: priced }
    // Two rows, in a different order than stored: the multiplier must follow the code
    const form: Record<string, unknown> = {
      'couriers.0.code': priced[1]!.code,
      'couriers.0.name': priced[1]!.name,
      'couriers.0.baseRate': '1',
      'couriers.0.perKgRate': '1',
      'couriers.0.codPercent': '1',
      'couriers.0.codMin': '1',
      'couriers.0.etaFast': '1',
      'couriers.0.etaSlow': '2',
      'couriers.0.active': 'yes',
    }
    assert.equal(tariffFromForm(form, withMultipliers).couriers[0]!.expressMultiplier, 2.2)
  })
})

describe('modesFromForm', () => {
  test('the app bridge posts strings, so yes is on', () => {
    assert.deepEqual(modesFromForm({ express: 'yes', surface: 'no' }), ['standard', 'express'])
  })
  test('checkboxes post booleans, so true is on too', () => {
    assert.deepEqual(modesFromForm({ express: true, surface: true }), ['standard', 'express', 'surface'])
  })
  test('nothing on leaves standard, the one mode a shop always has', () => {
    assert.deepEqual(modesFromForm({}), ['standard'])
    assert.deepEqual(modesFromForm({ express: 'no', surface: 'no' }), ['standard'])
  })
})

describe('parcelFromForm', () => {
  test('keeps the stored values for anything emptied or impossible', () => {
    const parcelIn = parcelFromForm({ itemWeightGrams: '', lengthCm: '-3', widthCm: 'abc', heightCm: '40' }, parcel)
    assert.deepEqual(parcelIn, { itemWeightGrams: 500, lengthCm: 20, widthCm: 15, heightCm: 40 })
  })
})
