/**
 * Copy for the errors a shopper can actually hit, mapped from the API's codes. The rules:
 *
 * - The message says what the shopper can do next (change the quantity, remove the code, sign in again).
 * - It never repeats a provider message, a stack, SQL, or an internal id. Unknown failures are generic on purpose.
 * - ORPC errors arrive as an instance in-process and as a plain object after crossing a boundary, so both shapes are read.
 */
interface ErrorShape {
  code?: unknown
  data?: unknown
  message?: unknown
  status?: unknown
}

const GENERIC = 'Something went wrong. Please try again.'

export function messageForError(error: unknown): string {
  const shape = asErrorShape(error)
  const inner = innerCode(shape)
  const data = asRecord(shape.data)

  switch (inner) {
    case 'OUT_OF_STOCK': {
      const available = typeof data?.available === 'number' ? data.available : undefined
      if (available === 0) return 'That piece just sold out.'
      if (available === 1) return 'Only 1 left — add one fewer and try again.'
      if (available !== undefined) return `Only ${available} left — add fewer and try again.`
      return 'That piece is no longer available in the quantity you chose.'
    }
    case 'VARIANT_NOT_FOUND':
    case 'MERCHANDISE_NOT_FOUND':
      return 'That option is no longer available. Remove it from your cart and pick another.'
    case 'CART_NOT_FOUND':
    case 'CART_COMPLETED':
      return 'That cart is no longer open. Your items are still in the shop.'
    case 'DISCOUNT_NOT_APPLICABLE':
      return 'This code cannot be used on this order. Remove it or try another.'
    case 'DISCOUNT_NOT_FOUND':
      return 'That code was not found. Check the spelling and try again.'
    case 'DISCOUNT_EXPIRED':
      return 'That code has expired.'
    case 'DISCOUNT_MIN_SUBTOTAL':
      return 'Your subtotal is below what this code needs.'
    case 'DISCOUNT_USAGE_LIMIT':
      return 'That code has already been used the maximum number of times.'
    case 'INVALID_SHIPPING_RATE':
      return 'That delivery option is no longer available. Choose another.'
    case 'INVALID_PAYMENT_METHOD':
      return 'That payment method is no longer available. Choose another.'
    case 'INVALID_ADDRESS':
      return 'Check the delivery address — something there was not accepted.'
    case 'UNAUTHORIZED':
      return 'Your session has expired. Sign in again to continue.'
    case 'TOO_MANY_REQUESTS':
      return 'Too many tries. Wait a moment and try again.'
    case 'INVALID_CODE':
      return 'That code is not right. Check it and try again.'
    case 'CUSTOMER_LOGIN_UNAVAILABLE':
      return 'This shop does not send email right now, so sign-in is unavailable.'
    case 'RATE_LIMITED':
      return 'Too many tries. Wait a moment and try again.'
    case 'NETWORK':
      return 'We could not reach the shop. Check your connection and try again.'
    default:
      return GENERIC
  }
}

/** True when the error says the session is gone, which is the one case the UI acts on rather than only reporting. */
export function isUnauthorized(error: unknown): boolean {
  return innerCode(asErrorShape(error)) === 'UNAUTHORIZED'
}

function asErrorShape(error: unknown): ErrorShape {
  if (typeof error === 'object' && error !== null) return error as ErrorShape
  return {}
}

function asRecord(value: unknown): Record<string, unknown> | undefined {
  return typeof value === 'object' && value !== null ? (value as Record<string, unknown>) : undefined
}

// ORPC puts the transport code on `code`; a domain reason the API adds sits on `data.code`. The domain reason is the
// more specific one, so it wins when both are present.
function innerCode(shape: ErrorShape): string | undefined {
  const data = asRecord(shape.data)
  if (typeof data?.code === 'string') return data.code
  if (typeof shape.code === 'string') return shape.code
  return undefined
}
