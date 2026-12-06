import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULT_PARCEL, type Config } from '../src/config'
import { DEFAULT_TARIFF } from '../src/tariff'
import { SettingsPage } from '../src/settings'

const render = (config: Config, currency = 'INR', offered?: { rates: number; couriers: number; active: number }) =>
  String(SettingsPage({ config, currency, carrierError: null, carrierOff: false, offered }))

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

test('every rate field accepts the fraction a merchant types', () => {
  // Without step="any" a number input sitting at 1.3 refuses 1.25 and 1.4: the merchant cannot correct the card
  const html = render({ shipFromPin: '110001', parcel: DEFAULT_PARCEL, tariff: DEFAULT_TARIFF })
  const numbers = [...html.matchAll(/<input[^>]*type="number"[^>]*>/g)].map((m) => m[0])
  assert.ok(numbers.length >= 8, `expected the rate fields, found ${numbers.length}`)
  for (const input of numbers) {
    const name = /name="([^"]+)"/.exec(input)?.[1] ?? input
    // Rupee and weight fields take a fraction; whole days take a whole number. Either way a step is stated,
    // because a missing one silently anchors to the rendered value.
    assert.match(input, /step="(any|1)"/, `${name} has no step, so a corrected value would be refused`)
    if (/Rate|Percent|codMin|Multiplier|Divisor|Weight|Cm/.test(name)) {
      assert.match(input, /step="any"/, `${name} is a typed amount and must accept a fraction`)
    }
  }
})

test('the page warns before the cap would hide a courier', () => {
  const html = render({ shipFromPin: '110001', parcel: DEFAULT_PARCEL, tariff: DEFAULT_TARIFF }, 'INR', {
    rates: 48,
    couriers: 8,
    active: 8,
  })
  assert.match(html, /More rates than checkout keeps/)
  assert.match(html, /48/)
})

test('the copy keeps its typographic quotes, not mojibake from a lost encoding', () => {
  const html = render({ shipFromPin: '110001', parcel: DEFAULT_PARCEL, tariff: DEFAULT_TARIFF })
  // A curly quote that lost its encoding shows up as these sequences; none belongs on the page
  for (const mojibake of ['ΓÇ', 'â€', '\uFFFD']) {
    assert.equal(html.includes(mojibake), false, `the page carries mojibake: ${mojibake}`)
  }
  // The apostrophe is HTML-escaped by JSX, so match the quote marks and the words, not the raw entity
  assert.match(html, /“I&#39;ve checked these rates”/)
})
