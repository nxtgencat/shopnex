// What the merchant set up, per shop: where parcels ship from, what one item weighs, and the rate card.
// Stored in the shop's own ShopNex under `config`, so the app keeps nothing itself.
//
// The confirmation gate lives here. A fresh install has a valid tariff full of indicative estimates, and
// without a gate it would quote invented rupee amounts under real courier names from the first page load.
// `isReady` therefore needs three things: a PIN to ship from, a tariff the merchant has confirmed, and a
// rupee shop. The settings page clears the confirmation whenever a number changes.
import type { ShopContext } from '@shopnex/app'
import { DEFAULT_TARIFF, validateTariff, type Tariff } from './tariff'
import type { Parcel, PricingConfig } from './pricing'
import { log } from './log'

export type Config = PricingConfig & { tariff: Tariff }

/** A small box and a half-kilo item: enough to price a first order, and the merchant can correct both. */
export const DEFAULT_PARCEL: Parcel = { itemWeightGrams: 500, lengthCm: 20, widthCm: 15, heightCm: 10 }

const KEY = 'config'

/** Two decimals is finer than any courier bills, and keeps a stored box readable. */
const sane = (n: unknown, fallback: number) =>
  typeof n === 'number' && Number.isFinite(n) && n > 0 ? n : fallback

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

/** The merchant says these are the rates: stamp the time, and the app may quote. */
export const confirmTariff = (config: Config): Config => ({
  ...config,
  tariff: { ...config.tariff, confirmedAt: new Date().toISOString() },
})

/** A confirmed card describes the numbers that were confirmed, so any change to them needs a new look. */
export function clearConfirmationOnEdit(previous: Tariff, next: Tariff): Tariff {
  const number = ({ confirmedAt: _ignored, ...rest }: Tariff) => JSON.stringify(rest)
  return number(previous) === number(next) ? next : { ...next, confirmedAt: null }
}

/** Ready to quote: a PIN to ship from, a confirmed card, and a shop that prices in rupees. */
export function isReady(config: Config, currency: string): boolean {
  return Boolean(config.shipFromPin) && Boolean(config.tariff.confirmedAt) && currency === 'INR'
}
