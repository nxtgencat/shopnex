// The settings page posts its forms the way the app bridge does: every control arrives as a string, and only
// real checkboxes arrive as booleans. These functions are the one place that turns that flat shape back into the
// nested tariff, and the one place that decides what an emptied or impossible field means.
//
// It lives apart from server.tsx so it can be tested without building an app: createShopnexApp() needs a key.
import type { DeliveryMode, Tariff } from './tariff'
import type { Parcel } from './pricing'

const text = (v: unknown) => (typeof v === 'string' ? v.trim() : '')

/**
 * A number the merchant typed, or the value already stored when the field is empty or impossible. `Number('')`
 * is 0, and 0 is a perfectly valid rupee amount, so an emptied field must never be read as one.
 */
function kept(v: unknown, fallback: number): number {
  const raw = text(v)
  if (raw === '') return fallback
  const n = Number(raw)
  return Number.isFinite(n) && n >= 0 ? n : fallback
}

const whole = (v: unknown, fallback: number) => {
  const n = kept(v, fallback)
  return Math.max(1, Math.round(n))
}

/** True for every form of "the merchant said yes": a checked box, or the "yes" the Select posts. */
const on = (v: unknown) => v === true || v === 'yes'

/**
 * The tariff as the settings form posts it (`couriers.0.baseRate` and friends, because a form cannot send nested
 * JSON), rebuilt against the card already stored. The stored row is found by its code, not its position, so the
 * optional multipliers stay with their courier when rows move. The validator is the only judge of the result.
 */
export function tariffFromForm(form: Record<string, unknown>, base: Tariff): Tariff {
  const byCode = new Map(base.couriers.map((c) => [c.code, c]))
  const couriers: Tariff['couriers'] = []
  for (let i = 0; form[`couriers.${i}.name`] !== undefined; i++) {
    const at = (field: string) => form[`couriers.${i}.${field}`]
    const code = text(at('code'))
    const known = byCode.get(code) ?? base.couriers[i]
    const row: Tariff['couriers'][number] = {
      code: code || (known?.code ?? ''),
      name: text(at('name')),
      baseRate: kept(at('baseRate'), known?.baseRate ?? 0),
      perKgRate: kept(at('perKgRate'), known?.perKgRate ?? 0),
      codPercent: kept(at('codPercent'), known?.codPercent ?? 0),
      codMin: kept(at('codMin'), known?.codMin ?? 0),
      etaDays: [whole(at('etaFast'), known?.etaDays[0] ?? 1), whole(at('etaSlow'), known?.etaDays[1] ?? 1)],
      active: text(at('active')) !== 'no',
    }
    // Only the rows that actually carry an override, so equal cards compare equal after a round trip
    if (known?.expressMultiplier !== undefined) row.expressMultiplier = known.expressMultiplier
    if (known?.surfaceDiscount !== undefined) row.surfaceDiscount = known.surfaceDiscount
    couriers.push(row)
  }
  return {
    ...base,
    zoneMultiplier: kept(form.zoneMultiplier, base.zoneMultiplier),
    volumetricDivisor: kept(form.volumetricDivisor, base.volumetricDivisor),
    couriers,
  }
}

/** Standard is the one mode a shop always offers; express and surface are the merchant's choice. */
export function modesFromForm(form: Record<string, unknown>): DeliveryMode[] {
  const modes: DeliveryMode[] = ['standard']
  if (on(form.express)) modes.push('express')
  if (on(form.surface)) modes.push('surface')
  return modes
}

/** The ship-from parcel, with anything emptied or impossible left as it was rather than becoming a zero box. */
export function parcelFromForm(form: Record<string, unknown>, base: Parcel): Parcel {
  return {
    itemWeightGrams: kept(form.itemWeightGrams, base.itemWeightGrams),
    lengthCm: kept(form.lengthCm, base.lengthCm),
    widthCm: kept(form.widthCm, base.widthCm),
    heightCm: kept(form.heightCm, base.heightCm),
  }
}
