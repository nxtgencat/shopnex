// The token behind /pay/:token.
//
// It carries only what the buyer's own page needs to show and to open Cashfree's checkout, so it is signed rather
// than encrypted: a tampered token is refused, and nothing secret is disclosed by reading it. The key is derived
// from the app's own key by the caller, which is what makes a link survive a restart (the discarded implementation
// sealed it with a random per-process key, so a deploy broke every live checkout).
import { createHmac, hkdfSync, timingSafeEqual } from 'node:crypto'

export type PayPayload = {
  paymentSessionId: string
  environment: 'sandbox' | 'production'
  orderNumber: number
  amountCents: number
  currency: string
  /** ISO: after this the page says the payment closed rather than opening Cashfree */
  expiresAt: string
}

const encode = (value: unknown) => Buffer.from(JSON.stringify(value), 'utf8').toString('base64url')

const sign = (body: string, key: string) => createHmac('sha256', key).update(body).digest()

/** `body.signature`, both base64url: readable by the page's owner, unforgeable by anyone else */
export function sealPayToken(payload: PayPayload, key: string): string {
  const body = encode(payload)
  return `${body}.${sign(body, key).toString('base64url')}`
}

/**
 * The payload a token names, or null. Null for every reason — malformed, wrong key, expired — because the page
 * shows one message for all of them and a caller must not be able to tell a forged token from an old one.
 */
export function readPayToken(token: string, key: string, now = Date.now()): PayPayload | null {
  const [body, signature] = token.split('.')
  if (!body || !signature) return null

  const given = Buffer.from(signature, 'base64url')
  const expected = sign(body, key)
  if (given.length !== expected.length || !timingSafeEqual(given, expected)) return null

  let payload: PayPayload
  try {
    payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')) as PayPayload
  } catch {
    return null
  }
  if (!isPayload(payload)) return null
  if (!(Date.parse(payload.expiresAt) > now)) return null
  return payload
}

/** A value that is not shaped like a payload is never used to open a checkout */
function isPayload(value: unknown): value is PayPayload {
  if (typeof value !== 'object' || value === null) return false
  const payload = value as Partial<PayPayload>
  return (
    typeof payload.paymentSessionId === 'string' &&
    payload.paymentSessionId.length > 0 &&
    (payload.environment === 'sandbox' || payload.environment === 'production') &&
    typeof payload.orderNumber === 'number' &&
    typeof payload.amountCents === 'number' &&
    typeof payload.currency === 'string' &&
    typeof payload.expiresAt === 'string'
  )
}

/** The key for these tokens: derived from the app's own key, under a name of its own so it is not the sealing key */
export function payTokenKey(appKey: string): Buffer {
  // HKDF with a distinct info string: the same secret never produces the same key for two purposes
  return Buffer.from(hkdfSync('sha256', Buffer.from(appKey, 'utf8'), Buffer.alloc(0), 'shopnex-cashfree-pay-v1', 32))
}
