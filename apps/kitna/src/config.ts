// What the merchant set up, per shop: where parcels ship from, what one item weighs, and the rate card.
// Stored in the shop's own ShopNex under `config`, so the app keeps nothing itself.
//
// The go-live gate lives here. A fresh install has a valid tariff full of indicative estimates, and without
// a gate it would quote invented rupee amounts under real courier names before the merchant ever opened
// settings. `isReady` therefore needs three things: a PIN to ship from, a tariff the merchant has saved at
// least once, and a rupee shop. Saving the settings page IS the check — every save stamps the card, and
// there is no separate confirmation step to forget.
import type { ShopContext } from '@shopnex/app'
import { DEFAULT_TARIFF, validateTariff, type Tariff } from './tariff'
import type { Parcel, PricingConfig } from './pricing'
import { log } from './log'

export type Config = PricingConfig & { tariff: Tariff }

/** A small box and a half-kilo item: enough to price a first order, and the merchant can correct both. */
export const DEFAULT_PARCEL: Parcel = { itemWeightGrams: 500, lengthCm: 20, widthCm: 15, heightCm: 10 }

const KEY = 'config'

/** Two decimals is finer than any courier bills, and keeps a stored box readable. */
const sane = (n: unknown, fallback: number) => (typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : fallback)

/** The shop's settings, with a bad or missing tariff replaced by the defaults rather than thrown on. */
export async function loadConfig(shop: ShopContext): Promise<Config> {
  const saved = (await shop.data.get<Partial<Config>>(KEY)) ?? {}
  const stored = validateTariff(saved.tariff ?? DEFAULT_TARIFF)
  if (!stored.ok) log.warn({ errors: stored.errors }, 'stored rate card is invalid; using the defaults')
  return {
    shipFromPin: saved.shipFromPin ?? null,
    parcel: {
      itemWeightGrams: sane(saved.parcel?.itemWeightGrams, DEFAULT_PARCEL.itemWeightGrams),
      lengthCm: sane(saved.parcel?.lengthCm, DEFAULT_PARCEL.lengthCm),
      widthCm: sane(saved.parcel?.widthCm, DEFAULT_PARCEL.widthCm),
      heightCm: sane(saved.parcel?.heightCm, DEFAULT_PARCEL.heightCm),
    },
    tariff: stored.ok ? stored.tariff : DEFAULT_TARIFF,
  }
}

/** Refuses to store a rate card a quote could not use, so a broken card never reaches the rates path. */
export async function saveConfig(shop: ShopContext, config: Config): Promise<void> {
  const checked = validateTariff(config.tariff)
  if (!checked.ok) throw new Error(checked.errors.join(' '))
  await shop.data.set(KEY, { ...config, tariff: checked.tariff })
}

/** Putting a card live: stamp the time it was saved, and the app may quote it. */
export const stampTariff = (tariff: Tariff): Tariff => ({ ...tariff, confirmedAt: new Date().toISOString() })

/** The merchant saved these rates: stamp them live. */
export const confirmTariff = (config: Config): Config => ({ ...config, tariff: stampTariff(config.tariff) })

/**
 * Back to the shipped card: the default couriers and multipliers, live from the reset save like any other save.
 * The merchant's payment mode and delivery modes are settings about checkout, not about the card, so they stay.
 */
export const resetTariff = (tariff: Tariff): Tariff => ({
  ...tariff,
  zoneMultiplier: DEFAULT_TARIFF.zoneMultiplier,
  volumetricDivisor: DEFAULT_TARIFF.volumetricDivisor,
  confirmedAt: new Date().toISOString(),
  couriers: DEFAULT_TARIFF.couriers.map((c) => ({ ...c, etaDays: [...c.etaDays] as [number, number] })),
})

/** Ready to quote: a PIN to ship from, a card saved at least once, and a shop that prices in rupees. */
export function isReady(config: Config, currency: string): boolean {
  return Boolean(config.shipFromPin) && Boolean(config.tariff.confirmedAt) && currency === 'INR'
}
