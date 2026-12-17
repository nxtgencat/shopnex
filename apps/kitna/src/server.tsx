// Kitna for ShopNex: a bundled carrier app on @shopnex/app. Runs next to ShopNex (its own process) and keeps
// its data in ShopNex (shop.data): a ship-from PIN, a default parcel, and the merchant's rate card.
//
//   GET  /                 Embedded settings page (session token)
//   POST /api/settings     The whole page in one save: PIN, parcel, rate card, payment and delivery modes
//   POST /api/config       Ship-from PIN and the default parcel
//   POST /api/tariff       The rate card
//   POST /api/reset-tariff Back to the shipped default card, live on save like every other save
//   POST /api/payment      The COD mode (off / always / separate)
//   POST /api/modes        Express and Surface
//   POST /shipping/rates   ShopNex: rates for this cart and address (carrier service)
//
// Nothing here calls the network on the rates path. A quote is arithmetic over the rate card and the currency
// the signed request already names, so checkout's five-second budget is never at risk and the app works with
// no credentials at all.
import { readFileSync } from 'node:fs'
import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { bodyLimit } from 'hono/body-limit'
import { createShopnexApp, type ShopContext } from '@shopnex/app'
import type { RatesRequest } from '@shopnex/app'
import { candidatesFor } from './pricing'
import { isReady, loadConfig, resetTariff, saveConfig, stampTariff, type Config } from './config'
import { normalizePin, validateTariff, type CodMode } from './tariff'
import { modesFromForm, parcelFromForm, settingsFromForm, tariffFromForm } from './form'
import { ratesFor } from './rates'
import { SettingsPage } from './settings'
import { log } from './log'

// Public origin ShopNex and the admin (iframe) reach this app at
const APP_URL = (process.env.KITNA_APP_URL || 'http://localhost:4800').replace(/\/$/, '')
// Listens on the URL's port unless the platform sets PORT (behind a proxy the public URL has none)
const PORT = Number(process.env.PORT || new URL(APP_URL).port || 4800)

const shopnex = createShopnexApp({
  icon: readFileSync(new URL('./icon.svg', import.meta.url), 'utf8'),
  clientId: 'app_kitna',
  appUrl: APP_URL,
  appKey: process.env.KITNA_APP_KEY,
  // Installed from Settings → Shipping or the discovery page: list the carrier service (not ready yet) right away
  onInstalled: async (shop) => void (await register(shop)),
})

const message = (error: unknown) => (error instanceof Error ? error.message : String(error))

/** The shop's currency, which is all Kitna needs from ShopNex to decide whether it can quote at all */
async function currencyOf(shop: ShopContext): Promise<string> {
  return (await shop.admin.api.get('/shop')).currency
}

/** Registers (or updates) the shop's carrier service; ready only once the PIN, the confirmation and the currency agree */
async function register(shop: ShopContext, config?: Config, currency?: string) {
  const cfg = config ?? (await loadConfig(shop))
  return shop.shipping.configure({
    name: 'Kitna',
    ratesUrl: `${APP_URL}/shipping/rates`,
    ready: isReady(cfg, currency ?? (await currencyOf(shop))),
  })
}

const app = new Hono()
app.route('/', shopnex.routes)

// --- settings (embedded page) ---

app.get('/', async (c) => {
  const shop = await shopnex.authenticate(c)
  const config = await loadConfig(shop)
  const currency = await currencyOf(shop)
  let carrierError: string | null = null
  let carrierOff = false
  // `active` is the merchant's switch in Settings → Shipping: registering doesn't turn it back on
  await register(shop, config, currency)
    .then((service) => (carrierOff = !service.active))
    .catch((error) => (carrierError = message(error)))
  const offered = offeredCounts(config, currency)
  return c.html(
    <SettingsPage
      config={config}
      currency={currency}
      carrierError={carrierError}
      carrierOff={carrierOff}
      offered={offered}
    />,
  )
})

/** What the card would offer for a sample cart: a 1 kg parcel, same zone, a ₹1000 invoice. */
function offeredCounts(config: Config, currency: string) {
  if (currency !== 'INR') return undefined
  const sample: RatesRequest = {
    kind: 'rates',
    id: 'settings',
    instance: 'settings',
    shopId: 'settings',
    currency,
    destination: { countryCode: 'IN', province: null, city: null, zip: '110002', address1: null, address2: null },
    items: [{ sku: null, fulfilledBy: null, title: 'Sample', quantity: 2, priceCents: 50_000 }],
    subtotalCents: 100_000,
  }
  const active = config.tariff.couriers.filter((c) => c.active).length
  const candidates = candidatesFor(config, config.tariff, sample)
  return {
    rates: candidates.length,
    couriers: new Set(candidates.map((c) => c.courier.code)).size,
    active,
  }
}

const body = async (c: { req: { json(): Promise<unknown> } }) =>
  ((await c.req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

/** Saves, re-registers, and answers what the page needs; a bad form is a 400 with the reasons, never a 500. */
async function commit(shop: ShopContext, config: Config, c: { json: (b: unknown, s?: number) => Response }) {
  try {
    await saveConfig(shop, config)
    await register(shop, config)
  } catch (error) {
    return c.json({ error: message(error) }, 400)
  }
  return c.json({ ok: true })
}

app.post('/api/config', async (c) => {
  const shop = await shopnex.authenticate(c)
  const input = await body(c)
  const pin = text(input.shipFromPin)
  if (pin && !normalizePin(pin)) return c.json({ error: 'An Indian PIN is six digits.' }, 400)
  const before = await loadConfig(shop)
  const after: Config = {
    ...before,
    shipFromPin: pin || null,
    parcel: parcelFromForm(input, before.parcel),
  }
  // Saving is the check: a saved card is a live card (see stampTariff in config.ts)
  after.tariff = stampTariff(after.tariff)
  return commit(shop, after, c)
})

app.post('/api/settings', async (c) => {
  const shop = await shopnex.authenticate(c)
  const input = await body(c)
  if (text(input.shipFromPin) && !normalizePin(text(input.shipFromPin)))
    return c.json({ error: 'An Indian PIN is six digits.' }, 400)
  if ('cod' in input && !['off', 'always', 'separate'].includes(text(input.cod)))
    return c.json({ error: 'Unknown payment mode.' }, 400)
  const before = await loadConfig(shop)
  const draft = settingsFromForm(input, before)
  const checked = validateTariff(draft.tariff)
  if (!checked.ok) return c.json({ error: checked.errors.join(' ') }, 400)
  const after: Config = { ...draft, tariff: stampTariff(checked.tariff) }
  return commit(shop, after, c)
})

app.post('/api/tariff', async (c) => {
  const shop = await shopnex.authenticate(c)
  const config = await loadConfig(shop)
  const checked = validateTariff(tariffFromForm(await body(c), config.tariff))
  if (!checked.ok) return c.json({ error: checked.errors.join(' ') }, 400)
  config.tariff = stampTariff(checked.tariff)
  return commit(shop, config, c)
})

app.post('/api/reset-tariff', async (c) => {
  const shop = await shopnex.authenticate(c)
  const config = await loadConfig(shop)
  config.tariff = resetTariff(config.tariff)
  return commit(shop, config, c)
})

app.post('/api/payment', async (c) => {
  const shop = await shopnex.authenticate(c)
  const mode = text((await body(c)).cod) as CodMode
  if (!['off', 'always', 'separate'].includes(mode)) return c.json({ error: 'Unknown payment mode.' }, 400)
  const config = await loadConfig(shop)
  config.tariff = stampTariff({ ...config.tariff, cod: mode })
  return commit(shop, config, c)
})

app.post('/api/modes', async (c) => {
  const shop = await shopnex.authenticate(c)
  const config = await loadConfig(shop)
  config.tariff = stampTariff({ ...config.tariff, modes: modesFromForm(await body(c)) })
  return commit(shop, config, c)
})

// --- ShopNex → app: rates for a cart ---

// The one public route, and it is signed. Refuse an oversized body before it is read or a signature is looked at.
app.use('/shipping/rates', bodyLimit({ maxSize: 64 * 1024 }))

// A failure is no rates, not an error: checkout carries on with the shop's other methods
app.post('/shipping/rates', async (c) => {
  let verified: Awaited<ReturnType<typeof shopnex.verifyRatesRequest>>
  try {
    verified = await shopnex.verifyRatesRequest(c)
  } catch (error) {
    // A bad signature, an unreachable key set, a missing key: no rates, never a 500 to a checkout
    log.error({ err: error }, 'could not verify a rates request')
    return c.json({ rates: [] })
  }
  try {
    const config = await loadConfig(verified.shop)
    // The signed request already names the shop's currency; asking ShopNex again would put a round trip inside
    // its own five-second shipping budget for nothing.
    return c.json(ratesFor(config, verified.request.currency, verified.request))
  } catch (error) {
    log.error({ err: error }, 'rates failed')
    return c.json({ rates: [] })
  }
})

app.onError((error, c) => {
  if (error instanceof HTTPException) return error.getResponse()
  log.error({ err: error }, 'unhandled error')
  return c.json({ error: message(error) }, 500)
})

serve({ fetch: app.fetch, port: PORT, hostname: process.env.HOST || undefined }, () =>
  log.info('Kitna app on %s (port %s)', APP_URL, PORT),
)

export { ratesFor } from './rates'
