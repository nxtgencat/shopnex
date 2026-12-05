import type { Cart, CartLine, ShippingRate } from '@shopnex/storefront-sdk'

/**
 * The cart's rules, kept pure so the drawer, the cart page and checkout cannot disagree.
 *
 * The one that matters most (Review Focus #2) is `lineStatus`: between adding and paying, a variant can sell out or be
 * unpublished. A line the API says is unavailable is **shown** with a reason and a way to remove it — never silently
 * dropped from the total, which would let a shopper check out believing they bought something they did not.
 */
export type LineProblem = 'unavailable' | 'empty' | null

export interface LineStatus {
  problem: LineProblem
}

export function lineStatus(line: Pick<CartLine, 'availableForSale' | 'quantity'>): LineStatus {
  if (line.quantity <= 0) return { problem: 'empty' }
  if (!line.availableForSale) return { problem: 'unavailable' }
  return { problem: null }
}

/** Total items, as the badge shows them: quantities added, not lines. */
export function cartCount(lines: Pick<CartLine, 'quantity'>[]): number {
  return lines.reduce((total, line) => total + line.quantity, 0)
}

/** The subtotal in minor units. Integer addition only; no currency maths is done in floats anywhere. */
export function cartSubtotal(lines: Pick<CartLine, 'cost'>[]): number {
  return lines.reduce((total, line) => total + line.cost.totalAmount.amountMinor, 0)
}

export type FreeShippingSignal =
  | { kind: 'unlocked' }
  | { kind: 'rate'; title: string; price: { amountMinor: number; currencyCode: string } }
  | null

/**
 * The only honest free-shipping message this API supports (scope sheet §5).
 *
 * `checkout.options` prices every rate **for this cart**, so a cheapest rate of 0 means shipping is free right now:
 * "Free shipping unlocked". Otherwise the message is the rate the shopper would pay ("Standard delivery ₹99"). The API
 * exposes no `freeAboveCents`, so a "₹X away" number cannot be told; this function never invents one.
 */
export function freeShippingSignal(rates: Pick<ShippingRate, 'title' | 'price'>[]): FreeShippingSignal {
  if (rates.length === 0) return null
  const cheapest = [...rates].sort((a, b) => a.price.amountMinor - b.price.amountMinor)[0]
  if (!cheapest) return null
  if (cheapest.price.amountMinor === 0) return { kind: 'unlocked' }
  return { kind: 'rate', title: cheapest.title, price: cheapest.price }
}

/** The cart's discount state, in the three shapes the UI needs to render. */
export interface CartDiscountState {
  code: string | null
  applicable: boolean
}

export function discountState(cart: Pick<Cart, 'discountCodes'>): CartDiscountState {
  const first = cart.discountCodes[0]
  if (!first) return { code: null, applicable: true }
  // The API keeps a code on the cart with `applicable: false` when it cannot be used, so the shopper can see it and remove
  // it rather than watch the field silently reset. The API sends no reason code here; the UI's copy is generic on purpose.
  return { code: first.code, applicable: first.applicable }
}
