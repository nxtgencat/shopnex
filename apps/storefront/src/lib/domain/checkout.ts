/**
 * Checkout's address rules. They mirror what the hosted checkout validates and what `checkout.complete` requires, so a guest
 * cannot get to the payment step with an address the server will reject.
 *
 * Two distinctions matter:
 *
 * - **Phone** is required to *place* the order, but not to *price* shipping. The first quote happens before the shopper has
 *   typed anything, so requiring it there would make the checkout ask for data it does not use yet.
 * - **`shipsTo`** is a hard gate only when the shop publishes a ship-to list. An empty list means "no restriction", which is
 *   what the API documents, not "ships nowhere".
 */
export interface CheckoutAddress {
  email: string
  firstName: string
  lastName: string
  company: string
  address1: string
  address2: string
  city: string
  province: string
  countryCode: string
  zip: string
  phone: string
}

export type AddressErrors = Partial<Record<keyof CheckoutAddress, string>>

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/
const DIGITS = /\d/g

export function checkoutCountries(shipToCountries: readonly string[]): readonly string[] {
  return shipToCountries.length > 0 ? shipToCountries : ['IN']
}

export function validateCheckout(address: CheckoutAddress, options: { requirePhone?: boolean } = {}): AddressErrors {
  const errors: AddressErrors = {}

  if (!address.email.trim()) errors.email = 'Enter your email'
  else if (!EMAIL.test(address.email.trim())) errors.email = 'Enter a valid email'

  if (!address.firstName.trim()) errors.firstName = 'Enter a first name'
  if (!address.lastName.trim()) errors.lastName = 'Enter a last name'
  if (!address.address1.trim()) errors.address1 = 'Enter a street address'
  if (!address.city.trim()) errors.city = 'Enter a city'
  if (!address.countryCode.trim()) errors.countryCode = 'Choose a country'

  const requirePhone = options.requirePhone !== false
  if (requirePhone && !address.phone.trim()) errors.phone = 'Enter a phone number'
  else if (address.phone.trim() && countDigits(address.phone) < 7) errors.phone = 'Enter a valid phone number'

  if (address.countryCode === 'IN') {
    if (!/^\d{6}$/.test(address.zip.trim())) errors.zip = 'Enter a 6-digit PIN code'
  } else if (address.zip.trim().length > 20) {
    errors.zip = 'Enter a valid postal code'
  }

  return errors
}

function countDigits(value: string): number {
  return (value.match(DIGITS) ?? []).length
}

/**
 * Whether the shop ships to a country. An empty `shipToCountries` is the API's "no restriction"; a non-empty list is the
 * shop's decision and the checkout must honour it.
 */
export function shipsTo(countryCode: string, shipToCountries: readonly string[]): boolean {
  if (shipToCountries.length === 0) return true
  return shipToCountries.includes(countryCode.toUpperCase())
}

/**
 * The address fields `checkout.options` accepts. Sending the whole address would be ignored, but it would also mean the
 * cache key changes when a field the quote does not use (a name) changes.
 */
export function addressForQuote(address: CheckoutAddress): {
  countryCode?: string
  province?: string
  city?: string
  zip?: string
  address1?: string
} {
  return {
    ...(address.countryCode ? { countryCode: address.countryCode.toUpperCase() } : {}),
    ...(address.province.trim() ? { province: address.province.trim() } : {}),
    ...(address.city.trim() ? { city: address.city.trim() } : {}),
    ...(address.zip.trim() ? { zip: address.zip.trim() } : {}),
    ...(address.address1.trim() ? { address1: address.address1.trim() } : {}),
  }
}
