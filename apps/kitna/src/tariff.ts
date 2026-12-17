// The rate card a merchant can correct, stored as JSON in the shop's own data. The defaults are indicative
// retail estimates for India's domestic couriers, not contract rates: nothing here goes live until the
// merchant saves the settings page (see config.ts).
//
// Every rupee field is a whole number of rupees for a same-zone shipment; the zone multiplier and the
// volumetric divisor are on the card, not in the code, so a merchant can soften a zone or change the box
// arithmetic without a deploy.

export type CodMode = 'off' | 'always' | 'separate'
export type DeliveryMode = 'standard' | 'express' | 'surface'

export type Courier = {
  /** Stable, and part of every rate code: "delhivery" */
  code: string
  name: string
  /** Rupees for the first 500 g, same zone */
  baseRate: number
  /** Rupees per extra 500 g, same zone */
  perKgRate: number
  /** Percentage of the invoice value a COD order costs */
  codPercent: number
  /** Rupees floor for the COD fee */
  codMin: number
  /** [fastest, slowest] days */
  etaDays: [number, number]
  /** Multiplies base and weight for an express rate. Default 1.5 */
  expressMultiplier?: number
  /** Multiplies base and weight for a surface rate. Default 0.7 */
  surfaceDiscount?: number
  /** The merchant offers this courier */
  active: boolean
}

export type Tariff = {
  version: 1
  currency: 'INR'
  /** Multiplier for a shipment between different PIN regions. Default 1.3 */
  zoneMultiplier: number
  /** cm³ per kg: (L × W × H) / divisor. Default 5000 */
  volumetricDivisor: number
  cod: CodMode
  modes: DeliveryMode[]
  /** ISO time the merchant last saved the settings page. Null only until that first save puts the card live. */
  confirmedAt: string | null
  couriers: Courier[]
}

/** India's domestic couriers, first 500 g same zone, from the design's table. */
export const DEFAULT_TARIFF: Tariff = {
  version: 1,
  currency: 'INR',
  zoneMultiplier: 1.3,
  volumetricDivisor: 5000,
  cod: 'off',
  modes: ['standard'],
  confirmedAt: null,
  couriers: [
    {
      code: 'india-post',
      name: 'India Post',
      baseRate: 25,
      perKgRate: 8,
      codPercent: 2,
      codMin: 35,
      etaDays: [5, 10],
      active: true,
    },
    {
      code: 'shadowfax',
      name: 'Shadowfax',
      baseRate: 35,
      perKgRate: 11,
      codPercent: 1.2,
      codMin: 18,
      etaDays: [4, 7],
      active: true,
    },
    {
      code: 'xpressbees',
      name: 'Xpressbees',
      baseRate: 38,
      perKgRate: 13,
      codPercent: 1.5,
      codMin: 20,
      etaDays: [3, 6],
      active: true,
    },
    {
      code: 'dtdc',
      name: 'DTDC',
      baseRate: 40,
      perKgRate: 12,
      codPercent: 1.5,
      codMin: 20,
      etaDays: [4, 6],
      active: true,
    },
    {
      code: 'ekart',
      name: 'Ekart',
      baseRate: 40,
      perKgRate: 14,
      codPercent: 1.5,
      codMin: 25,
      etaDays: [3, 5],
      active: true,
    },
    {
      code: 'ecom-express',
      name: 'Ecom Express',
      baseRate: 42,
      perKgRate: 14,
      codPercent: 1.5,
      codMin: 22,
      etaDays: [3, 5],
      active: true,
    },
    {
      code: 'delhivery',
      name: 'Delhivery',
      baseRate: 45,
      perKgRate: 15,
      codPercent: 1.5,
      codMin: 25,
      etaDays: [3, 5],
      active: true,
    },
    {
      code: 'blue-dart',
      name: 'Blue Dart',
      baseRate: 55,
      perKgRate: 20,
      codPercent: 2,
      codMin: 30,
      etaDays: [2, 4],
      active: true,
    },
  ],
}

const MODES: DeliveryMode[] = ['standard', 'express', 'surface']
const CODES = ['off', 'always', 'separate']

const isObject = (v: unknown): v is Record<string, unknown> => typeof v === 'object' && v !== null && !Array.isArray(v)
const isRupees = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v >= 0
const isPositive = (v: unknown): v is number => typeof v === 'number' && Number.isFinite(v) && v > 0
const isWhole = (v: unknown): v is number => typeof v === 'number' && Number.isInteger(v)

/** "110001" for a real PIN, null for anything else. A leading zero is kept: it is part of the PIN. */
export function normalizePin(value: string | null | undefined): string | null {
  if (typeof value !== 'string') return null
  const trimmed = value.trim()
  return /^\d{6}$/.test(trimmed) ? trimmed : null
}

/**
 * Everything wrong with a candidate tariff, or the tariff. The merchant's own editor sends untrusted JSON,
 * so this never throws and never trusts a field: every message names the row it came from.
 */
export function validateTariff(value: unknown): { ok: true; tariff: Tariff } | { ok: false; errors: string[] } {
  const errors: string[] = []
  if (!isObject(value)) return { ok: false, errors: ['The rate card must be an object.'] }

  if (value.version !== 1) errors.push('Unknown rate card version.')
  if (value.currency !== 'INR') errors.push('The rate card prices in rupees only.')
  if (!isPositive(value.zoneMultiplier)) errors.push('The zone multiplier must be greater than zero.')
  if (!isPositive(value.volumetricDivisor)) errors.push('The volumetric divisor must be greater than zero.')
  if (typeof value.cod !== 'string' || !CODES.includes(value.cod)) {
    errors.push('The payment mode must be off, always or separate.')
  }
  if (!Array.isArray(value.modes)) {
    errors.push('The delivery modes must be a list.')
  } else {
    const modes = value.modes as unknown[]
    for (const m of modes) {
      if (typeof m !== 'string' || !MODES.includes(m as DeliveryMode))
        errors.push(`Unknown delivery mode "${String(m)}".`)
    }
    if (new Set(modes).size !== modes.length) errors.push('A delivery mode is listed twice.')
  }
  if (value.confirmedAt !== null && typeof value.confirmedAt !== 'string') {
    errors.push('The confirmation time must be a timestamp or empty.')
  }

  if (!Array.isArray(value.couriers) || value.couriers.length === 0) {
    return { ok: false, errors: [...errors, 'The rate card needs at least one courier.'] }
  }

  const seen = new Set<string>()
  for (const [i, raw] of (value.couriers as unknown[]).entries()) {
    const row = `Row ${i + 1}`
    if (!isObject(raw)) {
      errors.push(`${row}: not a courier.`)
      continue
    }
    // A row with no name yet is the merchant mid-edit; call it by its row so the message still points at it
    const named = typeof raw.name === 'string' && raw.name.trim() ? raw.name.trim() : row
    const at = (m: string) => `${named}: ${m}`

    if (typeof raw.code !== 'string' || !/^[a-z0-9-]+$/.test(raw.code)) {
      errors.push(at('the code must be lowercase letters, digits and dashes.'))
    } else if (seen.has(raw.code)) {
      errors.push(at(`duplicate code "${raw.code}"; two couriers cannot share one.`))
    } else {
      seen.add(raw.code)
    }
    if (typeof raw.name !== 'string' || !raw.name.trim()) errors.push(at('a name is required.'))
    if (!isRupees(raw.baseRate)) errors.push(at('the base rate must be zero or more.'))
    if (!isRupees(raw.perKgRate)) errors.push(at('the per-500 g rate must be zero or more.'))
    if (!isPositive(raw.codPercent) || (raw.codPercent as number) > 100) {
      errors.push(at('the COD percentage must be above zero and at most 100.'))
    }
    if (!isRupees(raw.codMin)) errors.push(at('the COD floor must be zero or more.'))
    if (
      !Array.isArray(raw.etaDays) ||
      raw.etaDays.length !== 2 ||
      !isWhole(raw.etaDays[0]) ||
      !isWhole(raw.etaDays[1]) ||
      (raw.etaDays[0] as number) < 1 ||
      (raw.etaDays[0] as number) > (raw.etaDays[1] as number)
    ) {
      errors.push(at('the delivery days must be two whole numbers, fastest first.'))
    }
    if (raw.expressMultiplier !== undefined && !isPositive(raw.expressMultiplier)) {
      errors.push(at('the express multiplier must be greater than zero.'))
    }
    if (raw.surfaceDiscount !== undefined && !isPositive(raw.surfaceDiscount)) {
      errors.push(at('the surface discount must be greater than zero.'))
    }
    if (typeof raw.active !== 'boolean') errors.push(at('say whether it is offered.'))
  }

  return errors.length ? { ok: false, errors } : { ok: true, tariff: value as unknown as Tariff }
}
