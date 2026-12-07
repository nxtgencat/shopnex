/**
 * The shop's own contact details.
 *
 * These are the shop's facts, not the design's, and the storefront contract has no field for them (`Shop` carries a name, a
 * currency, its languages, SEO and its ship-to list — no phone, no social handles). Until the API grows one, they live here, in
 * a single place, rather than as strings scattered through the footer and the floating button. Changing the number is a
 * one-line edit here.
 *
 * `whatsapp` is stored as digits only in international form (country code first, no `+`, no spaces): that is what `wa.me`
 * accepts, and it lets the link be built without escaping.
 */
export const SHOP_CONTACT = {
  /** The shop's phone, as it should read to a person. */
  phoneDisplay: '9515154508',
  /** The same number in the form WhatsApp's click-to-chat link expects. */
  whatsapp: '919515154508',
  /** The Instagram handle, without the `@`. */
  instagram: 'srishtiartlier',
} as const

/** A `wa.me` link with an optional prefilled message. */
export function whatsappHref(message?: string): string {
  const base = `https://wa.me/${SHOP_CONTACT.whatsapp}`
  return message ? `${base}?text=${encodeURIComponent(message)}` : base
}

/** The shop's Instagram profile. */
export function instagramHref(): string {
  return `https://www.instagram.com/${SHOP_CONTACT.instagram}/`
}
