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

/** The merchant says these are the rates: stamp the time, and the app may quote. */
export const confirmTariff = (config: Config): Config => ({
  ...config,
  tariff: { ...config.tariff, confirmedAt: new Date().toISOString() },
})

/**
 * A tariff as a string, with every object's keys sorted. `shop.data` stores it in jsonb, and jsonb does not keep
 * key order, so comparing JSON.stringify of two equal cards would report a difference that is not there — and
 * drop the merchant's confirmation every time they pressed Save.
 */
export function canonical(value: unknown): string {
  const sort = (v: unknown): unknown => {
    if (Array.isArray(v)) return v.map(sort)
    if (v && typeof v === 'object') {
      const out: Record<string, unknown> = {}
      for (const k of Object.keys(v as Record<string, unknown>).sort()) out[k] = sort((v as Record<string, unknown>)[k])
      return out
    }
    return v
  }
  return JSON.stringify(sort(value))
}

/** A confirmed card describes the numbers that were confirmed, so any change to them needs a new look. */
export function clearConfirmationOnEdit(previous: Tariff, next: Tariff): Tariff {
  // Compare without the stamp itself, so the two cards are judged on their numbers alone
  const numbers = (t: Tariff) => canonical({ ...t, confirmedAt: null })
  return numbers(previous) === numbers(next) ? next : { ...next, confirmedAt: null }
}

/** Ready to quote: a PIN to ship from, a confirmed card, and a shop that prices in rupees. */
export function isReady(config: Config, currency: string): boolean {
  return Boolean(config.shipFromPin) && Boolean(config.tariff.confirmedAt) && currency === 'INR'
}

/**
 * Whether a settings save moved a number the confirmed card was checked against. The PIN decides every zone and
 * the parcel decides every billable slab, so changing either invalidates the confirmation as surely as editing a
 * rate does — otherwise the app would keep quoting against numbers the merchant never looked at.
 */
export function settingsChanged(previous: Config, next: Config): boolean {
  return canonical(previous.parcel) !== canonical(next.parcel) || previous.shipFromPin !== next.shipFromPin
}
