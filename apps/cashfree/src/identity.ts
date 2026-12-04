// The provider ids this app hands to Cashfree, and the ones it reads back.
//
// Cashfree has no server-side object it creates for us with a URL to remember (unlike a Stripe Checkout Session),
// so the app derives every id from ShopNex's own: a retry of the same session therefore cannot create a second
// order, and a webhook can name the session it is about without a lookup table.
//
//   order id   snx + <32 hex>        = 35 chars, [A-Za-z0-9_-], the whole session id, losslessly
//   refund id  <32 hex>              = the session id again, in Cashfree's alphanumeric alphabet (no hyphens)
//              <32 hex> + <letter>   = the 2nd, 3rd… provider order a fan-out refund touches
//
// The refund id is invertible for the first (and overwhelmingly common) case, which is why the refund webhook can
// call resolve/reject without keeping a map. A suffixed id is not invertible on purpose: it is found through the
// bounded forward map in state.ts, never guessed.
import { createHash } from 'node:crypto'

const HEX = /^[0-9a-f]{32}$/

/** A ShopNex id without separators (a UUID becomes 32 hex characters) */
const compact = (id: string) => id.replace(/[^A-Za-z0-9]/g, '').toLowerCase()

/**
 * The Cashfree order of a ShopNex payment session: deterministic, so a retried request reuses the same order and
 * a 409 means "this is my own earlier success", never "start a second one".
 */
export function cashfreeOrderId(sessionId: string): string {
  const id = `snx${compact(sessionId)}`
  if (id.length < 3 || id.length > 45) throw new Error(`A Cashfree order id must be 3-45 characters, got ${id.length}`)
  return id
}

/**
 * The Cashfree refund id for one provider order. `slot` 0 is the plain session id, which `sessionIdFromRefundId`
 * reads back. Slots 1 and up add a letter: still inside Cashfree's 3-40 alphanumeric rule, visibly not an inverse.
 */
export function refundIdFor(sessionId: string, slot = 0): string {
  const base = compact(sessionId)
  if (!HEX.test(base)) throw new Error(`A refund id needs a 32-character session id, got ${JSON.stringify(sessionId)}`)
  if (!Number.isInteger(slot) || slot < 0 || slot > 25) throw new Error(`Refund slot out of range: ${slot}`)
  const id = slot === 0 ? base : `${base}${String.fromCharCode(96 + slot)}`
  if (id.length < 3 || id.length > 40) throw new Error(`A Cashfree refund id must be 3-40 characters, got ${id.length}`)
  return id
}

/** The ShopNex refund session a Cashfree refund id names, when it can be read back */
export function sessionIdFromRefundId(refundId: string): string | null {
  const id = refundId.trim().toLowerCase()
  if (!HEX.test(id)) return null
  return `${id.slice(0, 8)}-${id.slice(8, 12)}-${id.slice(12, 16)}-${id.slice(16, 20)}-${id.slice(20)}`
}

/**
 * A deterministic idempotency key. Cashfree types `x-idempotency-key` as `format: UUID`, so the value is shaped
 * like one; a random per-attempt UUID would defeat the mechanism it exists for.
 */
export function idempotencyKey(kind: 'order' | 'refund', id: string): string {
  const hash = createHash('sha256').update(`${kind}:${id}`).digest('hex')
  const version = `4${hash.slice(13, 16)}`
  const variant = ((Number.parseInt(hash[16]!, 16) & 0x3) | 0x8).toString(16)
  return `${hash.slice(0, 8)}-${hash.slice(8, 12)}-${version}-${variant}${hash.slice(17, 20)}-${hash.slice(20, 32)}`
}
