import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULT_PARCEL, type Config } from '../src/config'
import { DEFAULT_TARIFF } from '../src/tariff'
import { SettingsPage } from '../src/settings'

const render = (config: Config, currency = 'INR') =>
  String(SettingsPage({ config, currency, carrierError: null, carrierOff: false }))

const confirmed = { ...DEFAULT_TARIFF, confirmedAt: '2026-12-05T00:00:00.000Z' }

test('an unconfirmed tariff shows Not set up and the confirm button', () => {
  const html = render({ shipFromPin: '110001', parcel: DEFAULT_PARCEL, tariff: DEFAULT_TARIFF })
  assert.match(html, /Not set up/)
  assert.match(html, /checked these rates/i)
  assert.match(html, /estimates, not live courier quotes/i)
})

test('a confirmed tariff says it is quoting', () => {
  const html = render({ shipFromPin: '110001', parcel: DEFAULT_PARCEL, tariff: confirmed })
  assert.match(html, /Quoting rates/)
})

test('a shop that is not INR is told it will never quote', () => {
  const html = render({ shipFromPin: '110001', parcel: DEFAULT_PARCEL, tariff: DEFAULT_TARIFF }, 'USD')
  assert.match(html, /rupees only/i)
  assert.match(html, /USD/)
})

test('every default courier appears with its base rate', () => {
  const html = render({ shipFromPin: '110001', parcel: DEFAULT_PARCEL, tariff: DEFAULT_TARIFF })
  for (const c of DEFAULT_TARIFF.couriers) assert.match(html, new RegExp(c.name))
  assert.match(html, /25/)
})

test('the page posts to the routes the server answers', () => {
  const html = render({ shipFromPin: '110001', parcel: DEFAULT_PARCEL, tariff: DEFAULT_TARIFF })
  for (const action of ['/api/config', '/api/tariff', '/api/confirm', '/api/payment', '/api/modes']) {
    assert.match(html, new RegExp(action.replace(/\//g, '\\/')))
  }
})
