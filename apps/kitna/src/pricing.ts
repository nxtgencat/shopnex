// What an India courier would charge for this cart, this PIN to that PIN. Pure arithmetic over the merchant's
// rate card: no network, no clock, no storage, so every rupee in a test is a rupee a buyer would see.
//
// The formula is the one Indian couriers bill by, not a guess:
//   chargeable = max(1 kg minimum, items × item weight, volumetric)
//   billable   = rounded up to the next 500 g
//   base       = first-500 g rate, scaled for a different PIN region
//   weight     = each extra 500 g, scaled the same way
//   COD        = a percentage of what the courier collects, or its floor
import type { Rate, RatesRequest } from '@shopnex/app'
import { normalizePin, type Courier, type DeliveryMode, type Tariff } from './tariff'
import { log } from './log'

/** What a cart weighs and measures. ShopNex stores neither, so the merchant gives one of each. */
export type Parcel = { itemWeightGrams: number; lengthCm: number; widthCm: number; heightCm: number }

/** The settings a quote needs. `Config` in config.ts adds the tariff to it. */
export type PricingConfig = { shipFromPin: string | null; parcel: Parcel }

/** ShopNex slices a carrier's answer to this many rates before it validates them. */
const MAX_RATES = 20
/** Beyond a courier's standard domestic limit; no honest price, so no rate. */
const MAX_KG = 50
/** The modes in the order they are offered, so a tie in price is resolved the same way every time. */
const MODE_ORDER: DeliveryMode[] = ['standard', 'express', 'surface']

const round3 = (n: number) => Math.round(n * 1000) / 1000

/**
 * The weight a courier bills before slabs: India's 1 kg minimum, the items' own weight, or the volumetric
 * weight of the merchant's box, whichever is largest. Items are the ones the shop ships itself.
 */
export function chargeableWeight(
  items: { quantity: number }[],
  parcel: Parcel,
  tariff: Tariff,
): number {
  const pieces = items.reduce((sum, i) => sum + i.quantity, 0)
  const actual = (pieces * parcel.itemWeightGrams) / 1000
  const volumetric =
    (parcel.lengthCm * parcel.widthCm * parcel.heightCm) / (tariff.volumetricDivisor || 5000)
  return round3(Math.max(1, actual, volumetric))
}

/** Couriers bill in 500 g steps, always rounded up: 1.8 kg is 2 kg, 1.01 kg is 1.5 kg. */
export function billableWeight(chargeable: number): number {
  return Math.ceil(chargeable * 2) / 2
}

/** The first digit of an Indian PIN is its postal region: 1 is Delhi, 4 is Mumbai, 7 is Kolkata. */
export function sameZone(fromPin: string, toPin: string): boolean {
  return fromPin[0] === toPin[0]
}

/** What the courier collects on a COD order, in rupees: only the items it carries, never another app's parcel. */
const collectableRupees = (request: RatesRequest) =>
  request.items.filter((i) => !i.fulfilledBy).reduce((sum, i) => sum + i.priceCents * i.quantity, 0) / 100

type Candidate = { courier: Courier; mode: DeliveryMode; cod: boolean; priceCents: number; eta: [number, number] }

/** The rupees one courier charges for one mode, before the COD fee. */
function freight(courier: Courier, mode: DeliveryMode, billable: number, zone: number) {
  const scale =
    mode === 'express' ? (courier.expressMultiplier ?? 1.5) : mode === 'surface' ? (courier.surfaceDiscount ?? 0.7) : 1
  const base = courier.baseRate * zone * scale
  const weight = billable > 0.5 ? (billable - 0.5) * 2 * courier.perKgRate * zone * scale : 0
  return base + weight
}

/** Delivery days for a mode: express is a day quicker, surface two to three days slower. */
function etaFor(courier: Courier, mode: DeliveryMode): [number, number] {
  const [fast, slow] = courier.etaDays
  if (mode === 'express') return [Math.max(1, fast - 1), Math.max(1, slow - 1)]
  if (mode === 'surface') return [fast + 2, slow + 3]
  return [fast, slow]
}

/** Which payment variants one courier offers: a prepaid rate, a COD rate, or both. */
function paymentVariants(mode: Tariff['cod']): boolean[] {
  if (mode === 'off') return [false]
  if (mode === 'always') return [true]
  return [false, true]
}

const rateName = (courier: Courier, mode: DeliveryMode, cod: boolean, bothPaymentModes: boolean) => {
  const parts = [courier.name]
  if (mode !== 'standard') parts.push(mode === 'express' ? 'Express' : 'Surface')
  if (cod) parts.push('COD')
  else if (bothPaymentModes) parts.push('Prepaid')
  return parts.join(' ')
}

/** A stable id for a choice, with no price in it: the same inputs produce the same code when the order is placed. */
const rateCode = (courier: Courier, mode: DeliveryMode, cod: boolean, bothPaymentModes: boolean) => {
  const base = `kitna:${courier.code}:${mode}`
  if (!bothPaymentModes) return base
  return `${base}:${cod ? 'cod' : 'prepaid'}`
}

/**
 * The rates to offer at checkout: the merchant's active couriers, their modes, and their payment variants,
 * cheapest first and never more than ShopNex will keep. An empty list is not an error — checkout falls back
 * to the shop's flat rates — and every reason to return one is a reason this app cannot price the cart.
 */
export function quoteRates(config: PricingConfig, tariff: Tariff, request: RatesRequest): Rate[] {
  if (request.currency !== 'INR') {
    log.warn('quotes need a rupee shop (this one is %s)', request.currency)
    return []
  }
  if (request.destination.countryCode.toUpperCase() !== 'IN') return []
  const fromPin = normalizePin(config.shipFromPin)
  const toPin = normalizePin(request.destination.zip)
  if (!fromPin || !toPin) return []
  if (!tariff.confirmedAt) return []

  const active = tariff.couriers.filter((c) => c.active)
  if (active.length === 0) return []

  const own = request.items.filter((i) => !i.fulfilledBy)
  if (own.length === 0) return []

  const chargeable = chargeableWeight(own, config.parcel, tariff)
  if (chargeable > MAX_KG) {
    log.warn('a %s kg parcel is beyond a domestic courier; no rates', chargeable)
    return []
  }
  const billable = billableWeight(chargeable)
  const zone = sameZone(fromPin, toPin) ? 1 : tariff.zoneMultiplier
  const invoice = collectableRupees(request)
  const bothPaymentModes = tariff.cod === 'separate'
  const modes = MODE_ORDER.filter((m) => tariff.modes.includes(m))

  const candidates: Candidate[] = []
  for (const courier of active) {
    for (const mode of modes) {
      const base = freight(courier, mode, billable, zone)
      for (const cod of paymentVariants(tariff.cod)) {
        const fee = cod ? Math.max((invoice * courier.codPercent) / 100, courier.codMin) : 0
        candidates.push({
          courier,
          mode,
          cod,
          priceCents: Math.round(base + fee) * 100,
          eta: etaFor(courier, mode),
        })
      }
    }
  }

  return candidates
    .sort((a, b) => a.priceCents - b.priceCents)
    .slice(0, MAX_RATES)
    .map(({ courier, mode, cod, priceCents, eta }) => ({
      code: rateCode(courier, mode, cod, bothPaymentModes),
      name: rateName(courier, mode, cod, bothPaymentModes),
      priceCents,
      description: `${eta[0]}-${eta[1]} days`,
    }))
}
