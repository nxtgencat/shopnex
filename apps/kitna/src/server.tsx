// Kitna for ShopNex: a bundled carrier app on @shopnex/app. Runs next to ShopNex (its own process) and keeps
// its data in ShopNex (shop.data): a ship-from PIN, a default parcel, and the merchant's rate card.
//
//   GET  /                 Embedded settings page (session token)          — added in settings.tsx
//   POST /api/config       Ship-from PIN and the default parcel
//   POST /api/tariff       The rate card
//   POST /api/confirm      "I've checked these rates"
//   POST /api/payment      The COD mode (off / always / separate)
//   POST /api/modes        Express and Surface
//   POST /shipping/rates   ShopNex: rates for this cart and address (carrier service)
//
// Nothing here calls the network. A quote is arithmetic over the rate card, so checkout's five-second budget
// is never at risk and the app works with no credentials at all.
import { readFileSync } from 'node:fs'
import { serve } from '@hono/node-server'
import { Hono } from 'hono'
import { HTTPException } from 'hono/http-exception'
import { createShopnexApp, type ShopContext } from '@shopnex/app'
import {
  clearConfirmationOnEdit,
  confirmTariff,
  isReady,
  loadConfig,
  saveConfig,
  type Config,
} from './config'
import { normalizePin, validateTariff, type CodMode, type DeliveryMode, type Tariff } from './tariff'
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

/** Registers (or updates) the shop's carrier service; ready only once the PIN, the confirmation and the currency agree */
async function register(shop: ShopContext, config?: Config) {
  const cfg = config ?? (await loadConfig(shop))
  const currency = (await shop.admin.api.get('/shop')).currency
  return shop.shipping.configure({
    name: 'Kitna',
    ratesUrl: `${APP_URL}/shipping/rates`,
    ready: isReady(cfg, currency),
  })
}

const app = new Hono()
app.route('/', shopnex.routes)

// --- settings (embedded page) ---

app.get('/', async (c) => {
  const shop = await shopnex.authenticate(c)
  const config = await loadConfig(shop)
  const currency = (await shop.admin.api.get('/shop')).currency
  let carrierError: string | null = null
  let carrierOff = false
  // `active` is the merchant's switch in Settings → Shipping: registering doesn't turn it back on
  await register(shop, config)
    .then((service) => (carrierOff = !service.active))
    .catch((error) => (carrierError = message(error)))
  return c.html(<SettingsPage config={config} currency={currency} carrierError={carrierError} carrierOff={carrierOff} />)
})
const body = async (c: { req: { json(): Promise<unknown> } }) =>
  ((await c.req.json().catch(() => ({}))) ?? {}) as Record<string, unknown>
const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '')
const number = (v: unknown, fallback: number, max: number) => {
  const n = Number(v)
  return Number.isFinite(n) && n > 0 && n <= max ? n : fallback
}
const rounded = (v: unknown, fallback: number) => {
  const n = Number(v)
  return Number.isFinite(n) && n >= 0 ? n : fallback
}

/**
 * The rate card as the settings form posts it: `couriers.0.baseRate` and friends, because a form cannot send
 * nested JSON. Rebuild the shape the validator expects and let it be the only judge of the result.
 */
function tariffFromForm(form: Record<string, unknown>, base: Tariff): Tariff {
  const couriers: Tariff['couriers'] = []
  for (let i = 0; form[`couriers.${i}.name`] !== undefined; i++) {
    const at = (field: string) => form[`couriers.${i}.${field}`]
    const known = base.couriers[i]
    couriers.push({
      code: text(at('code')) || known?.code || '',
      name: text(at('name')),
      baseRate: rounded(at('baseRate'), known?.baseRate ?? 0),
      perKgRate: rounded(at('perKgRate'), known?.perKgRate ?? 0),
      codPercent: rounded(at('codPercent'), known?.codPercent ?? 0),
      codMin: rounded(at('codMin'), known?.codMin ?? 0),
      etaDays: [
        Math.max(1, Math.round(rounded(at('etaFast'), known?.etaDays[0] ?? 1))),
        Math.max(1, Math.round(rounded(at('etaSlow'), known?.etaDays[1] ?? 1))),
      ],
      active: text(at('active')) !== 'no',
      expressMultiplier: known?.expressMultiplier,
      surfaceDiscount: known?.surfaceDiscount,
    })
  }
  return {
    ...base,
    zoneMultiplier: rounded(form.zoneMultiplier, base.zoneMultiplier),
    volumetricDivisor: rounded(form.volumetricDivisor, base.volumetricDivisor),
    couriers,
  }
}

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
  const config = await loadConfig(shop)
  config.shipFromPin = pin || null
  config.parcel = {
    itemWeightGrams: number(input.itemWeightGrams, config.parcel.itemWeightGrams, 100_000),
    lengthCm: number(input.lengthCm, config.parcel.lengthCm, 300),
    widthCm: number(input.widthCm, config.parcel.widthCm, 300),
    heightCm: number(input.heightCm, config.parcel.heightCm, 300),
  }
  return commit(shop, config, c)
})

app.post('/api/tariff', async (c) => {
  const shop = await shopnex.authenticate(c)
  const config = await loadConfig(shop)
  const checked = validateTariff(tariffFromForm(await body(c), config.tariff))
  if (!checked.ok) return c.json({ error: checked.errors.join(' ') }, 400)
  config.tariff = clearConfirmationOnEdit(config.tariff, checked.tariff)
  return commit(shop, config, c)
})

app.post('/api/confirm', async (c) => {
  const shop = await shopnex.authenticate(c)
  return commit(shop, confirmTariff(await loadConfig(shop)), c)
})

app.post('/api/payment', async (c) => {
  const shop = await shopnex.authenticate(c)
  const mode = text((await body(c)).cod) as CodMode
  if (!['off', 'always', 'separate'].includes(mode)) return c.json({ error: 'Unknown payment mode.' }, 400)
  const config = await loadConfig(shop)
  config.tariff = clearConfirmationOnEdit(config.tariff, { ...config.tariff, cod: mode })
  return commit(shop, config, c)
})

app.post('/api/modes', async (c) => {
  const shop = await shopnex.authenticate(c)
  const input = await body(c)
  const modes = (['standard', 'express', 'surface'] as DeliveryMode[]).filter((m) => input[m] === true)
  const config = await loadConfig(shop)
  // Standard is what a merchant offers unless they say otherwise, and an empty list would leave nothing to buy
  const next: DeliveryMode[] = modes.length ? modes : ['standard']
  config.tariff = clearConfirmationOnEdit(config.tariff, { ...config.tariff, modes: next })
  return commit(shop, config, c)
})

// --- ShopNex → app: rates for a cart ---

// A failure is no rates, not an error: checkout carries on with the shop's other methods
app.post('/shipping/rates', async (c) => {
  const { request, shop } = await shopnex.verifyRatesRequest(c)
  try {
    const config = await loadConfig(shop)
    const currency = (await shop.admin.api.get('/shop')).currency
    return c.json(ratesFor(config, currency, request))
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
export type { Tariff }
