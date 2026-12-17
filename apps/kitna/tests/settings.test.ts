import assert from 'node:assert/strict'
import { test } from 'node:test'
import { DEFAULT_PARCEL, type Config } from '../src/config'
import { DEFAULT_TARIFF } from '../src/tariff'
import { SettingsPage } from '../src/settings'

const render = (config: Config, currency = 'INR', offered?: { rates: number; couriers: number; active: number }) =>
  String(SettingsPage({ config, currency, carrierError: null, carrierOff: false, offered }))

const confirmed = { ...DEFAULT_TARIFF, confirmedAt: '2026-12-05T00:00:00.000Z' }

test('a never-saved tariff shows Not set up and says saving puts it live — no separate confirm step', () => {
  const html = render({ shipFromPin: '110001', parcel: DEFAULT_PARCEL, tariff: DEFAULT_TARIFF })
  assert.match(html, /Not set up/)
  assert.match(html, /press “Save changes”/)
  assert.match(html, /estimates, not live courier quotes/i)
  assert.equal(html.includes('checked these rates'), false)
  assert.equal(html.includes('/api/confirm'), false)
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
  for (const action of ['/api/settings', '/api/reset-tariff']) {
    assert.match(html, new RegExp(action.replace(/\//g, '\\/')))
  }
  // One form for the page: the old per-card saves are gone, so nothing can be half-saved by accident
  for (const stale of ['/api/config', '/api/tariff"', '/api/payment', '/api/modes', '/api/confirm']) {
    assert.equal(html.includes(stale), false, `${stale} should no longer be posted by the page`)
  }
})

test('there is exactly one Save button on the page', () => {
  const html = render({ shipFromPin: '110001', parcel: DEFAULT_PARCEL, tariff: DEFAULT_TARIFF })
  const labels = [...html.matchAll(/<button type="submit"[^>]*>([^<]*)<\/button>/g)].map((m) => m[1])
  assert.deepEqual(
    labels.filter((l) => l?.startsWith('Save')),
    ['Save changes'],
  )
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

test('the rate card is one table with one tick per row and a collapsed add-a-courier panel', () => {
  const html = render({ shipFromPin: '110001', parcel: DEFAULT_PARCEL, tariff: DEFAULT_TARIFF })
  const i = DEFAULT_TARIFF.couriers.length
  // Adding is a collapsed panel, not a phantom row: its fields post the next index with no code and no tick,
  // so a filled-in name alone is the signal to add a courier
  assert.match(html, new RegExp(`name="couriers\\.${i}\\.name"`))
  assert.match(html, new RegExp(`name="couriers\\.${i}\\.code" value=""`))
  assert.equal(html.includes(`name="couriers.${i}.active"`), false)
  assert.match(html, /Add a courier/)
  assert.equal(html.includes('Add a courier…'), false)
  // One checkbox per existing row: ticked keeps the courier, unticked removes it on save
  for (let n = 0; n < DEFAULT_TARIFF.couriers.length; n++)
    assert.match(html, new RegExp(`name="couriers\\.${n}\\.active"`))
  assert.equal(html.includes('.remove'), false)
  assert.match(html, /Reset rate card to defaults/)
  // The preview column prices one typical item per courier: Delhivery ₹45 + ₹15 for the second 500 g
  assert.match(html, /₹60/)
  assert.match(html, /1 item, same zone/)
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
  assert.match(html, /“Save changes”/)
})
