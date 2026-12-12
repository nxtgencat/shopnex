// Formatting ShopNex money (dependency-free, for servers and theme scripts alike)
import type { Money } from './schemas'

const formats = new Map<string, Intl.NumberFormat>()

/** In a browser, the language of the page (<html lang>), so a theme script needs no setup; English anywhere else */
const pageLanguage = () =>
  (globalThis as { document?: { documentElement?: { lang?: string } } }).document?.documentElement?.lang || 'en'

function format(currencyCode: string, locale: string, whole = false) {
  const key = `${whole ? 'whole|' : ''}${locale}|${currencyCode}`
  let f = formats.get(key)
  if (!f) {
    const options: Intl.NumberFormatOptions = whole
      ? { style: 'currency', currency: currencyCode, maximumFractionDigits: 0, minimumFractionDigits: 0 }
      : { style: 'currency', currency: currencyCode }
    try {
      f = new Intl.NumberFormat(locale, options)
    } catch {
      // A tag the runtime can't parse must not break a price: fall back to English
      f = new Intl.NumberFormat('en', options)
    }
    formats.set(key, f)
  }
  return f
}

/**
 * "$19.99" from ShopNex money (integer minor units: cents for USD, yen for JPY), written the way `locale` writes it:
 * "19,99 $US" in French. The default is English on a server and the page's language in a browser.
 */
export function formatMoney(money: Money, locale: string = pageLanguage()) {
  const f = format(money.currencyCode, locale)
  const digits = f.resolvedOptions().maximumFractionDigits ?? 2
  const perUnit = 10 ** digits
  // A whole amount (no paise/cents) shows no fraction: ₹2,000, not ₹2,000.00. Amounts with a
  // fraction keep the currency's full precision (₹2,000.50). moneyAmount is unaffected.
  if (digits > 0 && money.amountMinor % perUnit === 0) {
    return format(money.currencyCode, locale, true).format(money.amountMinor / perUnit)
  }
  return f.format(money.amountMinor / perUnit)
}

/** "19.99": the amount in major units with the currency's own number of decimals, no symbol or grouping */
export function moneyAmount(money: Money) {
  const digits = format(money.currencyCode, 'en').resolvedOptions().maximumFractionDigits ?? 2
  return (money.amountMinor / 10 ** digits).toFixed(digits)
}

/** How many digits follow the decimal point in `currencyCode`: 0 for JPY, 2 for USD, 3 for BHD */
export function currencyDigits(currencyCode: string) {
  return format(currencyCode, 'en').resolvedOptions().maximumFractionDigits ?? 2
}

/** Text typed in a price field ("19.99", "1,000") → integer minor units, null when empty, NaN for junk or too many decimals */
export function parseMoney(text: string, currencyCode: string): number | null {
  const trimmed = text.trim().replace(/,/g, '')
  if (trimmed === '') return null
  const digits = currencyDigits(currencyCode)
  const pattern = digits === 0 ? /^-?\d+$/ : new RegExp(`^-?\\d*(\\.\\d{0,${digits}})?$`)
  if (!pattern.test(trimmed) || !/\d/.test(trimmed)) return Number.NaN
  return Math.round(Number(trimmed) * 10 ** digits)
}
