/**
 * Money is integer minor units everywhere in the API and in this app; the only division is the one that turns a minor
 * unit into the major unit the formatter wants.
 *
 * Locale rule (scope sheet): INR always uses `en-IN`, so a price reads ₹1,49,999 in every shop language. Every other
 * currency follows the shop's language when it is a valid BCP 47 tag, and English otherwise.
 *
 * The number of decimals is read back from the currency, not assumed: JPY has none, KWD has three, and a hard-coded
 * /100 would be wrong for both.
 */
export interface Money {
  amountMinor: number
  currencyCode: string
}

export function formatMoney(money: Money, language?: string): string {
  const locale = money.currencyCode === 'INR' ? 'en-IN' : usableLocale(language)
  const digits = fractionDigits(money.currencyCode, locale)
  // The design prints whole rupees (₹1,49,999), never ₹1,49,999.00. A price that really has paise still shows them.
  const fraction = money.currencyCode === 'INR' && money.amountMinor % 100 === 0 ? 0 : digits
  const value = money.amountMinor / 10 ** digits

  try {
    return new Intl.NumberFormat(locale, {
      style: 'currency',
      currency: money.currencyCode,
      minimumFractionDigits: fraction,
      maximumFractionDigits: fraction,
    }).format(value)
  } catch {
    // An unknown currency code must never blank a price: show the number with the code.
    return `${money.currencyCode} ${value.toFixed(digits)}`
  }
}

function usableLocale(language: string | undefined): string {
  if (!language) return 'en'
  try {
    // Intl throws a RangeError for a structurally invalid tag, which is the only signal available without a list.
    return Intl.NumberFormat.supportedLocalesOf(language).length > 0 ? language : 'en'
  } catch {
    return 'en'
  }
}

function fractionDigits(currencyCode: string, locale: string): number {
  try {
    return (
      new Intl.NumberFormat(locale, { style: 'currency', currency: currencyCode }).resolvedOptions()
        .maximumFractionDigits ?? 2
    )
  } catch {
    return 2
  }
}
